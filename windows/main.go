package main

import (
	"embed"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"
)

//go:embed app
var embeddedApp embed.FS

func findBrowserExe(candidates []string) string {
	for _, p := range candidates {
		if _, err := os.Stat(p); err == nil {
			return p
		}
	}
	return ""
}

func main() {
	subFS, err := fs.Sub(embeddedApp, "app")
	if err != nil {
		os.Exit(1)
	}

	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		os.Exit(1)
	}
	port := ln.Addr().(*net.TCPAddr).Port
	url := fmt.Sprintf("http://127.0.0.1:%d/index.html", port)

	mux := http.NewServeMux()
	mux.Handle("/", http.FileServer(http.FS(subFS)))

	srv := &http.Server{Handler: mux}
	go func() {
		_ = srv.Serve(ln)
	}()

	localAppData := os.Getenv("LOCALAPPDATA")
	if localAppData == "" {
		localAppData = os.TempDir()
	}
	profileDir := filepath.Join(localAppData, "HJCommandDeck", "Profile")
	_ = os.MkdirAll(profileDir, 0755)

	edgePaths := []string{
		filepath.Join(os.Getenv("ProgramFiles(x86)"), "Microsoft", "Edge", "Application", "msedge.exe"),
		filepath.Join(os.Getenv("ProgramFiles"), "Microsoft", "Edge", "Application", "msedge.exe"),
		filepath.Join(localAppData, "Microsoft", "Edge", "Application", "msedge.exe"),
	}
	chromePaths := []string{
		filepath.Join(os.Getenv("ProgramFiles"), "Google", "Chrome", "Application", "chrome.exe"),
		filepath.Join(os.Getenv("ProgramFiles(x86)"), "Google", "Chrome", "Application", "chrome.exe"),
		filepath.Join(localAppData, "Google", "Chrome", "Application", "chrome.exe"),
	}

	browser := findBrowserExe(edgePaths)
	if browser == "" {
		browser = findBrowserExe(chromePaths)
	}

	if browser != "" {
		cmd := exec.Command(
			browser,
			"--app="+url,
			"--user-data-dir="+profileDir,
			"--window-size=1440,920",
			"--no-first-run",
			"--no-default-browser-check",
		)
		cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
		if err := cmd.Start(); err == nil {
			_ = cmd.Wait()
			_ = srv.Close()
			return
		}
	}

	// Fallback to system default browser
	fb := exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	fb.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	_ = fb.Start()

	// Keep local server alive while user interacts
	select {
	case <-time.After(12 * time.Hour):
	}
}
