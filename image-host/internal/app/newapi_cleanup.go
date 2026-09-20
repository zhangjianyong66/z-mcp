package app

import (
	"errors"
	"os"
	"path/filepath"
	"time"
)

func (a *App) runNewAPIMediaCleanup() {
	defer close(a.cleanupDone)
	ticker := time.NewTicker(a.config.NewAPICleanupInterval)
	defer ticker.Stop()
	for {
		select {
		case <-ticker.C:
			if err := a.cleanupNewAPIMedia(); err != nil {
				a.logger.Warn("newapi-media cleanup failed", "error", err)
			}
		case <-a.cleanupStop:
			return
		}
	}
}

func (a *App) cleanupNewAPIMedia() error {
	entries, err := os.ReadDir(a.config.NewAPIMediaDir)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	cutoff := a.now().Add(-a.config.NewAPIMediaTTL)
	for _, entry := range entries {
		if entry.IsDir() || !newAPIMediaNamePattern.MatchString(entry.Name()) {
			continue
		}
		path := filepath.Join(a.config.NewAPIMediaDir, entry.Name())
		info, statErr := entry.Info()
		if statErr != nil {
			return statErr
		}
		if info.ModTime().Before(cutoff) {
			if removeErr := os.Remove(path); removeErr != nil && !errors.Is(removeErr, os.ErrNotExist) {
				return removeErr
			}
		}
	}
	return nil
}
