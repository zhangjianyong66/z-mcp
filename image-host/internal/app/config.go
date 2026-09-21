package app

import (
	"errors"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

const (
	defaultListenAddr            = "127.0.0.1:8080"
	defaultUploadDir             = "./uploads"
	defaultPublicBaseURL         = "http://localhost:8080"
	defaultNewAPIMediaTTL        = 24 * time.Hour
	defaultNewAPICleanupInterval = time.Hour
)

// Config contains the runtime settings required by the HTTP application.
type Config struct {
	ListenAddr              string
	UploadDir               string
	UploadPassword          string
	SessionSecret           string
	PublicBaseURL           string
	CookieSecure            bool
	NewAPIMediaDir          string
	NewAPIMediaTTL          time.Duration
	NewAPICleanupInterval   time.Duration
	NewAPIMediaUploadTokens []string
}

// LoadConfig reads configuration from environment variables.
func LoadConfig() (Config, error) {
	secure, err := envBool("COOKIE_SECURE", true)
	if err != nil {
		return Config{}, err
	}

	cfg := Config{
		ListenAddr:              envOrDefault("LISTEN_ADDR", defaultListenAddr),
		UploadDir:               envOrDefault("UPLOAD_DIR", defaultUploadDir),
		UploadPassword:          os.Getenv("UPLOAD_PASSWORD"),
		SessionSecret:           os.Getenv("SESSION_SECRET"),
		PublicBaseURL:           envOrDefault("PUBLIC_BASE_URL", defaultPublicBaseURL),
		CookieSecure:            secure,
		NewAPIMediaDir:          envOrDefault("NEWAPI_MEDIA_DIR", ""),
		NewAPIMediaTTL:          durationSecondsOrDefault("NEWAPI_MEDIA_TTL_SECONDS", int64(defaultNewAPIMediaTTL/time.Second)),
		NewAPICleanupInterval:   durationSecondsOrDefault("NEWAPI_MEDIA_CLEANUP_INTERVAL_SECONDS", int64(defaultNewAPICleanupInterval/time.Second)),
		NewAPIMediaUploadTokens: commaSeparated(os.Getenv("NEWAPI_MEDIA_UPLOAD_TOKENS")),
	}
	if cfg.NewAPIMediaDir == "" {
		cfg.NewAPIMediaDir = cfg.UploadDir + "/newapi-media"
	}
	if err := cfg.Validate(); err != nil {
		return Config{}, err
	}
	return cfg, nil
}

// Validate rejects missing secrets and malformed public URLs before startup.
func (c Config) Validate() error {
	if strings.TrimSpace(c.ListenAddr) == "" {
		return errors.New("LISTEN_ADDR 不能为空")
	}
	if strings.TrimSpace(c.UploadDir) == "" {
		return errors.New("UPLOAD_DIR 不能为空")
	}
	if strings.TrimSpace(c.NewAPIMediaDir) == "" {
		return errors.New("NEWAPI_MEDIA_DIR 不能为空")
	}
	if c.NewAPIMediaTTL <= 0 {
		return errors.New("NEWAPI_MEDIA_TTL_SECONDS 必须大于 0")
	}
	if c.NewAPICleanupInterval <= 0 {
		return errors.New("NEWAPI_MEDIA_CLEANUP_INTERVAL_SECONDS 必须大于 0")
	}
	if strings.TrimSpace(os.Getenv("NEWAPI_MEDIA_UPLOAD_TOKENS")) != "" && len(c.NewAPIMediaUploadTokens) == 0 {
		return errors.New("NEWAPI_MEDIA_UPLOAD_TOKENS 不能包含空 Token")
	}
	if c.UploadPassword == "" {
		return errors.New("缺少必填环境变量 UPLOAD_PASSWORD")
	}
	if len(c.SessionSecret) < 32 {
		return errors.New("SESSION_SECRET 至少需要 32 个字符")
	}

	u, err := url.Parse(c.PublicBaseURL)
	if err != nil || u.Host == "" || u.User != nil || (u.Scheme != "http" && u.Scheme != "https") || (u.Path != "" && u.Path != "/") || u.RawQuery != "" || u.Fragment != "" {
		return errors.New("PUBLIC_BASE_URL 必须是完整的 HTTP 或 HTTPS 地址")
	}
	return nil
}

func commaSeparated(raw string) []string {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	tokens := make([]string, 0, len(parts))
	for _, part := range parts {
		if token := strings.TrimSpace(part); token != "" {
			tokens = append(tokens, token)
		}
	}
	return tokens
}

func durationSecondsOrDefault(name string, fallback int64) time.Duration {
	value := os.Getenv(name)
	if value == "" {
		return time.Duration(fallback) * time.Second
	}
	seconds, err := strconv.ParseInt(value, 10, 64)
	if err != nil || seconds <= 0 {
		return 0
	}
	return time.Duration(seconds) * time.Second
}

func envOrDefault(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func envBool(name string, fallback bool) (bool, error) {
	value := os.Getenv(name)
	if value == "" {
		return fallback, nil
	}
	parsed, err := strconv.ParseBool(value)
	if err != nil {
		return false, errors.New(name + " 必须是 true 或 false")
	}
	return parsed, nil
}
