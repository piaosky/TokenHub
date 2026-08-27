//go:build !windows

package dbschema

import (
	"errors"
	"os"
	"syscall"
)

// tryLockFile takes an exclusive non-blocking lock over the whole file using
// flock(2), the primitive standalone migrate, repair, and contract commands
// share with in-process schema executors on Unix hosts.
func tryLockFile(handle *os.File) error {
	return syscall.Flock(int(handle.Fd()), syscall.LOCK_EX|syscall.LOCK_NB)
}

// unlockFile releases a lock previously taken by tryLockFile.
func unlockFile(handle *os.File) error {
	return syscall.Flock(int(handle.Fd()), syscall.LOCK_UN)
}

// isFileLockHeld reports whether err means another process currently holds
// the lock, so callers should keep polling within their bounded wait.
func isFileLockHeld(err error) bool {
	return errors.Is(err, syscall.EWOULDBLOCK) || errors.Is(err, syscall.EAGAIN)
}
