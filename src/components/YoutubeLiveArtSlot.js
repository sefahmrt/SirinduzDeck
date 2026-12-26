import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from './Press';

const INIT_SCRIPT = `
  (function() {
    if (!document.getElementById('yt-pure-video-style')) {
      var st = document.createElement('style');
      st.id = 'yt-pure-video-style';
      st.textContent = \`
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          width: 100vw !important;
          height: 100vh !important;
          overflow: hidden !important;
          background: #000 !important;
        }
        header, nav, footer,
        ytm-mobile-topbar-renderer,
        ytm-pivot-bar-renderer,
        ytm-item-section-renderer,
        ytm-engagement-panel-section-list-renderer,
        ytm-comments-entry-point-header-renderer,
        .related-items-container,
        .ytp-chrome-top,
        .ytp-chrome-bottom,
        .ytp-gradient-top,
        .ytp-gradient-bottom,
        .ytp-watermark,
        .ytp-pause-overlay,
        .ytp-endscreen-content,
        .ytp-ce-element,
        .mobile-topbar-header,
        .player-controls-background,
        .player-controls-content {
          display: none !important;
          opacity: 0 !important;
          pointer-events: none !important;
        }
        #player, #player-container-id, .html5-video-player, .html5-video-container {
          position: fixed !important;
          inset: 0 !important;
          width: 100vw !important;
          height: 100vh !important;
          margin: 0 !important;
          padding: 0 !important;
          z-index: 999999 !important;
          background: #000 !important;
        }
        video {
          position: fixed !important;
          inset: 0 !important;
          width: 100vw !important;
          height: 100vh !important;
          object-fit: cover !important;
          z-index: 999999 !important;
          background: #000 !important;
        }
      \`;
      document.documentElement.appendChild(st);
    }
    var v = document.querySelector('video');
    if (v) {
      v.muted = true;
      v.controls = false;
      v.playsInline = true;
      v.playbackRate = 1.0;
    }
  })();
  true;
`;

const YoutubeLiveArtSlot = React.memo(function YoutubeLiveArtSlot({
  mediaInfo,
  style,
  width = 320,
  height = 180,
  fullscreen = false,
  onToggleFullscreen,
}) {
  const [failed, setFailed] = useState(false);
  const webRef = useRef(null);
  const mountedIdRef = useRef('');
  const lastSeekAtRef = useRef(0);
  const prevRawRef = useRef(null);
  const loadSyncTimerRef = useRef(null);

  const yt = mediaInfo && mediaInfo.youtube && mediaInfo.youtube.videoId ? mediaInfo.youtube : null;
  const videoId = yt ? String(yt.videoId) : '';
  const playing = Boolean(yt && yt.playing);
  const rawTime = yt ? Math.max(0, Number(yt.time) || 0) : 0;
  const sentAt = yt && yt.updatedAt ? Number(yt.updatedAt) : Date.now();
  const artwork = mediaInfo && mediaInfo.artwork ? String(mediaInfo.artwork) : null;

  useEffect(() => {
    setFailed(false);
    mountedIdRef.current = '';
    prevRawRef.current = null;
  }, [videoId]);

  useEffect(
    () => () => {
      clearTimeout(loadSyncTimerRef.current);
    },
    []
  );

  const syncTimeOnly = useCallback(
    (force) => {
      if (!videoId || failed || !webRef.current) return;
      const now = Date.now();
      const jumped = prevRawRef.current !== null && Math.abs(rawTime - prevRawRef.current) > 2.5;
      prevRawRef.current = rawTime;

      const allowSeek = force || jumped || now - lastSeekAtRef.current > 1500;
      const liveTime = playing ? rawTime + Math.min(2.0, Math.max(0, (now - sentAt) / 1000)) : rawTime;
      const target = Number(liveTime.toFixed(2));
      const threshold = jumped ? 0.6 : 2.2;

      const js = `
        (function() {
          try {
            var v = document.querySelector('video');
            if (!v) return;
            v.muted = true;
            v.controls = false;
            if (v.playbackRate !== 1.0) v.playbackRate = 1.0;
            var cur = Number(v.currentTime) || 0;
            var diff = Math.abs(cur - ${target});
            if (${allowSeek ? 'true' : 'false'} && diff > ${threshold}) {
              if (isFinite(v.duration) && v.duration > 0) {
                v.currentTime = Math.min(${target}, Math.max(0, v.duration - 0.5));
              } else {
                v.currentTime = ${target};
              }
            }
            if (${playing ? 'true' : 'false'}) {
              if (v.paused) v.play().catch(function(){});
            } else {
              if (!v.paused) v.pause();
            }
          } catch (e) {}
        })();
        true;
      `;

      if (allowSeek) lastSeekAtRef.current = now;
      webRef.current.injectJavaScript(js);
    },
    [videoId, failed, rawTime, playing, sentAt]
  );

  const floorSec = Math.floor(rawTime);
  useEffect(() => {
    syncTimeOnly(false);
  }, [videoId, playing, floorSec, failed, syncTimeOnly]);

  if (!videoId || failed) {
    return (
      <View style={[styles.wrap, { width, height }, style]}>
        {artwork ? (
          <Image source={{ uri: artwork }} style={styles.media} resizeMode="cover" />
        ) : (
          <View style={styles.placeholder} />
        )}
      </View>
    );
  }

  if (!mountedIdRef.current) {
    mountedIdRef.current = videoId;
  }

  return (
    <View style={[styles.wrap, { width, height }, style]}>
      <View style={styles.webLock} pointerEvents="none">
        <WebView
          ref={webRef}
          key={mountedIdRef.current}
          source={{ uri: `https://m.youtube.com/watch?v=${encodeURIComponent(videoId)}` }}
          style={styles.media}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          injectedJavaScriptBeforeContentLoaded={INIT_SCRIPT}
          onLoadEnd={() => {
            if (webRef.current) webRef.current.injectJavaScript(INIT_SCRIPT);
            clearTimeout(loadSyncTimerRef.current);
            loadSyncTimerRef.current = setTimeout(() => syncTimeOnly(true), 400);
          }}
          onError={() => setFailed(true)}
          onHttpError={(e) => {
            const code = e && e.nativeEvent ? Number(e.nativeEvent.statusCode) : 0;
            if (code >= 400) setFailed(true);
          }}
        />
      </View>

      {onToggleFullscreen ? (
        <Pressable
          style={styles.fsBtn}
          onPress={onToggleFullscreen}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={fullscreen ? 'Tam ekrandan çık' : 'Tam ekran aç'}
        >
          <Ionicons name={fullscreen ? 'contract-outline' : 'expand-outline'} size={16} color="#fff" />
        </Pressable>
      ) : null}
    </View>
  );
});

export default YoutubeLiveArtSlot;

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    borderRadius: 14,
    backgroundColor: '#000',
    position: 'relative',
  },
  webLock: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  media: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  placeholder: {
    flex: 1,
    backgroundColor: '#121216',
  },
  fsBtn: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(9,11,15,0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
});
