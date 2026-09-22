package app

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

const maxNewAPIMediaFiles = 9

var newAPIMediaNamePattern = regexp.MustCompile(`^[0-9a-f]{32}\.(?:jpg|png|gif|webp|mp3|wav|ogg|m4a|mp4|webm|mov)$`)

type newAPIMediaItem struct {
	data []byte
	kind uploadType
}

type newAPIMediaResponse struct {
	ID          string    `json:"id"`
	URL         string    `json:"url"`
	ContentType string    `json:"content_type"`
	Size        int       `json:"size"`
	SHA256      string    `json:"sha256"`
	ExpiresAt   time.Time `json:"expires_at"`
}

func (a *App) handleNewAPIMediaUpload(w http.ResponseWriter, r *http.Request) {
	reader, err := newImageMultipartReader(w, r)
	if err != nil {
		writeNewAPIMediaError(w, err)
		return
	}
	item, err := readNewAPIMediaPart(reader, "file")
	if err != nil {
		writeNewAPIMediaError(w, err)
		return
	}
	if extra, err := reader.NextPart(); !errors.Is(err, io.EOF) {
		if extra != nil {
			_ = extra.Close()
		}
		writeError(w, http.StatusBadRequest, "请求只能包含一个 file 媒体文件")
		return
	}
	result, err := a.persistNewAPIMedia(item)
	if err != nil {
		a.logger.Error("persist newapi-media file", "error", err)
		writeError(w, http.StatusInternalServerError, "文件保存失败，请稍后重试")
		return
	}
	writeJSON(w, http.StatusCreated, result)
}

func (a *App) handleNewAPIMediaBatchUpload(w http.ResponseWriter, r *http.Request) {
	reader, err := newImageMultipartReader(w, r)
	if err != nil {
		writeNewAPIMediaError(w, err)
		return
	}
	items := make([]newAPIMediaItem, 0, maxNewAPIMediaFiles)
	for {
		part, nextErr := reader.NextPart()
		if errors.Is(nextErr, io.EOF) {
			break
		}
		if nextErr != nil {
			writeNewAPIMediaError(w, nextErr)
			return
		}
		if len(items) >= maxNewAPIMediaFiles {
			_ = part.Close()
			writeError(w, http.StatusBadRequest, "最多上传 9 个媒体文件")
			return
		}
		if part.FormName() != "file" || part.FileName() == "" {
			_ = part.Close()
			writeError(w, http.StatusBadRequest, "批量请求只能包含 file 媒体文件")
			return
		}
		item, readErr := readNewAPIMediaPartFromPart(part)
		if readErr != nil {
			writeNewAPIMediaError(w, readErr)
			return
		}
		items = append(items, item)
	}
	if len(items) == 0 {
		writeError(w, http.StatusBadRequest, "请选择要上传的媒体文件")
		return
	}
	results := make([]newAPIMediaResponse, 0, len(items))
	createdPaths := make([]string, 0, len(items))
	for _, item := range items {
		result, persistErr := a.persistNewAPIMedia(item)
		if persistErr != nil {
			for _, createdPath := range createdPaths {
				_ = os.Remove(createdPath)
			}
			a.logger.Error("persist newapi-media batch file", "error", persistErr)
			writeError(w, http.StatusInternalServerError, "文件保存失败，请稍后重试")
			return
		}
		results = append(results, result)
		createdPaths = append(createdPaths, filepath.Join(a.config.NewAPIMediaDir, result.ID+filepath.Ext(result.URL)))
	}
	writeJSON(w, http.StatusCreated, map[string]any{"items": results})
}

func newImageMultipartReader(w http.ResponseWriter, r *http.Request) (*multipart.Reader, error) {
	r.Body = http.MaxBytesReader(w, r.Body, maxVideoBytes*maxNewAPIMediaFiles+(2<<20))
	reader, err := r.MultipartReader()
	if err != nil {
		return nil, errors.New("请选择要上传的媒体文件")
	}
	return reader, nil
}

func readNewAPIMediaPart(reader *multipart.Reader, field string) (newAPIMediaItem, error) {
	part, err := reader.NextPart()
	if err != nil {
		if errors.Is(err, io.EOF) {
			return newAPIMediaItem{}, errors.New("请选择要上传的媒体文件")
		}
		return newAPIMediaItem{}, err
	}
	if part.FormName() != field || part.FileName() == "" {
		_ = part.Close()
		return newAPIMediaItem{}, errors.New("请求必须包含 file 媒体文件")
	}
	return readNewAPIMediaPartFromPart(part)
}

func readNewAPIMediaPartFromPart(part *multipart.Part) (newAPIMediaItem, error) {
	declaration, _, err := mime.ParseMediaType(part.Header.Get("Content-Type"))
	if err != nil {
		_ = part.Close()
		return newAPIMediaItem{}, errUnsupportedFile
	}
	kind, ok := allowedUploadTypes[strings.ToLower(declaration)]
	if !ok || (!kind.image && !isAudioVideo(kind.mime)) {
		_ = part.Close()
		return newAPIMediaItem{}, errUnsupportedFile
	}
	data, readErr := io.ReadAll(io.LimitReader(part, kind.maxBytes+1))
	closeErr := part.Close()
	if readErr != nil {
		return newAPIMediaItem{}, readErr
	}
	if closeErr != nil {
		return newAPIMediaItem{}, closeErr
	}
	if int64(len(data)) > kind.maxBytes {
		return newAPIMediaItem{}, &fileTooLargeError{maxBytes: kind.maxBytes}
	}
	if len(data) == 0 {
		return newAPIMediaItem{}, errors.New("文件不能为空")
	}
	if !kind.matches(data) {
		return newAPIMediaItem{}, errors.New("文件内容与声明的类型不一致")
	}
	return newAPIMediaItem{data: data, kind: kind}, nil
}

func isAudioVideo(mimeType string) bool {
	return strings.HasPrefix(mimeType, "audio/") || strings.HasPrefix(mimeType, "video/")
}

func (a *App) persistNewAPIMedia(item newAPIMediaItem) (newAPIMediaResponse, error) {
	if err := os.MkdirAll(a.config.NewAPIMediaDir, 0o750); err != nil {
		return newAPIMediaResponse{}, err
	}
	digest := sha256.Sum256(item.data)
	for attempt := 0; attempt < 5; attempt++ {
		random := make([]byte, 16)
		if _, err := rand.Read(random); err != nil {
			return newAPIMediaResponse{}, err
		}
		id := hex.EncodeToString(random)
		name := id + item.kind.extension
		path := filepath.Join(a.config.NewAPIMediaDir, name)
		file, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o640)
		if errors.Is(err, os.ErrExist) {
			continue
		}
		if err != nil {
			return newAPIMediaResponse{}, err
		}
		if _, err := file.Write(item.data); err != nil {
			_ = file.Close()
			_ = os.Remove(path)
			return newAPIMediaResponse{}, err
		}
		if err := file.Sync(); err != nil {
			_ = file.Close()
			_ = os.Remove(path)
			return newAPIMediaResponse{}, err
		}
		if err := file.Close(); err != nil {
			_ = os.Remove(path)
			return newAPIMediaResponse{}, err
		}
		if err := os.Chtimes(path, a.now(), a.now()); err != nil {
			_ = os.Remove(path)
			return newAPIMediaResponse{}, err
		}
		return newAPIMediaResponse{ID: id, URL: cleanBaseURL(a.config.PublicBaseURL) + "/media/newapi-media/" + name, ContentType: item.kind.mime, Size: len(item.data), SHA256: hex.EncodeToString(digest[:]), ExpiresAt: a.now().Add(a.config.NewAPIMediaTTL).UTC()}, nil
	}
	return newAPIMediaResponse{}, errors.New("无法生成唯一文件名")
}

func (a *App) handleNewAPIMedia(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("name")
	if !newAPIMediaNamePattern.MatchString(name) {
		http.NotFound(w, r)
		return
	}
	file, err := os.Open(filepath.Join(a.config.NewAPIMediaDir, name))
	if errors.Is(err, os.ErrNotExist) {
		http.NotFound(w, r)
		return
	}
	if err != nil {
		a.logger.Error("open newapi-media file", "error", err)
		http.Error(w, "文件读取失败", http.StatusInternalServerError)
		return
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil || !info.Mode().IsRegular() || info.ModTime().Add(a.config.NewAPIMediaTTL).Before(a.now()) {
		http.NotFound(w, r)
		return
	}
	kind, ok := uploadTypeForExtension(filepath.Ext(name))
	if !ok || (!kind.image && !isAudioVideo(kind.mime)) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", kind.mime)
	w.Header().Set("Cache-Control", "public, max-age=3600")
	http.ServeContent(w, r, name, info.ModTime(), file)
}

func writeNewAPIMediaError(w http.ResponseWriter, err error) {
	var sizeErr *fileTooLargeError
	switch {
	case errors.As(err, &sizeErr):
		writeError(w, http.StatusRequestEntityTooLarge, "文件不能超过 "+sizeLabel(sizeErr.maxBytes))
	case errors.Is(err, errUnsupportedFile):
		writeError(w, http.StatusUnsupportedMediaType, "只支持 PNG、JPEG、GIF、WebP、MP3、WAV、OGG、M4A、MP4、WebM 和 MOV 文件")
	default:
		writeError(w, http.StatusBadRequest, err.Error())
	}
}
