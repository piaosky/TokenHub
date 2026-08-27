//go:build windows

package dbschema

import (
	"errors"
	"os"

	"golang.org/x/sys/windows"
)

// errLockViolation matches ERROR_LOCK_VIOLATION, the status LockFileEx reports
// with LOCKFILE_FAIL_IMMEDIATELY when another handle holds the byte range.
const errLockViolation = windows.Errno(33)

// tryLockFile takes an exclusive non-blocking lock over the first byte of the
// file using LockFileEx, mirroring the flock-based coordination on Unix.
func tryLockFile(handle *os.File) error {
	var overlapped windows.Overlapped
	return windows.LockFileEx(windows.Handle(handle.Fd()), windows.LOCKFILE_EXCLUSIVE_LOCK|windows.LOCKFILE_FAIL_IMMEDIATELY, 0, 1, 0, &overlapped)
}

// unlockFile releases a lock previously taken by tryLockFile.
func unlockFile(handle *os.File) error {
	var overlapped windows.Overlapped
	return windows.UnlockFileEx(windows.Handle(handle.Fd()), 0, 1, 0, &overlapped)
}

// isFileLockHeld reports whether err means another process currently holds
// the lock, so callers should keep polling within their bounded wait.
func isFileLockHeld(err error) bool {
	return errors.Is(err, errLockViolation)
}
