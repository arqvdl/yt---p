/**
 * ============================================================================
 * SIM STUDIO UNLIMITED — User Guide & Architecture Entry Point
 * ============================================================================
 * (a) First video from a preset: Open [Rule] → pick any of the Original 15 or
 *     Creator Modes → press Play (Space) → open [Record] → Record Segment.
 * (b) Invent a rule with the visual builder: Open [Rule] → switch to "Visual
 *     Builder" → click "Add Rule Block" → select WHEN trigger & DO action.
 * (c) Build from an idea without an API: Open [Idea], copy the prompt, ask any
 *     model for Segment JSON, then paste and apply its response.
 * (d) Add a coded rule: Append a module to CODED_RULE_REGISTRY in
 *     src/engine/codedRules.ts (empty commented template: `custom-template`).
 * (e) Record YouTube 16:9 vs Shorts 9:16: Switch format in TopBar (or press F)
 *     or use Playlist → "Shorts Version (9:16)" → [Record] → WebM download.
 * (f) Save / Load Project: Open [Project] → Save/Load JSON (autosaves live).
 * (g) Make a Thumbnail: Open [Record] → Thumbnail Studio → Export Split PNG.
 * ============================================================================
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  FolderOpen,
  Lightbulb,
  ListVideo,
  Share2,
  Sliders,
  Video,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  EditTool,
  LayoutPreset,
  ProjectState,
  Segment,
  SidebarTab,
  SimTelemetry,
  StageFormat,
} from './types/studio';
import { StudioAudioEngine } from './engine/audioEngine';
import {
  MY_RULE_SLOTS,
  ORIGINAL_15_PRESETS,
  createInitialProject,
} from './engine/presets';
import {
  createHistory,
  deserializeProject,
  getDefaultLayoutForFormat,
  getStageDimensions,
  pushHistory,
  redoHistory,
  sanitizeFilename,
  serializeProject,
  undoHistory,
  type HistoryState,
} from './engine/pureLogic';
import { SimulationEngine } from './engine/simulationEngine';
import { TopBar } from './components/TopBar';
import { OnboardingOverlay } from './components/OnboardingOverlay';
import { ScenePanel } from './components/panels/ScenePanel';
import { RulePanel } from './components/panels/RulePanel';
import { SegmentPanel } from './components/panels/SegmentPanel';
import { PlaylistPanel } from './components/panels/PlaylistPanel';
import { AudioPanel } from './components/panels/AudioPanel';
import { RecordPanel } from './components/panels/RecordPanel';
import { PublishPanel } from './components/panels/PublishPanel';
import { ProjectPanel } from './components/panels/ProjectPanel';
import { IdeaPanel } from './components/panels/IdeaPanel';

const STORAGE_KEY = 'sim-studio-unlimited-v1';
const ONBOARDING_KEY = 'sim-studio-onboarding-dismissed';

const TABS: { id: SidebarTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'scene', label: 'Scene', icon: Box },
  { id: 'rule', label: 'Rule', icon: Wand2 },
  { id: 'idea', label: 'Idea', icon: Lightbulb },
  { id: 'segment', label: 'Segment', icon: Sliders },
  { id: 'playlist', label: 'Playlist', icon: ListVideo },
  { id: 'audio', label: 'Audio', icon: Volume2 },
  { id: 'record', label: 'Record', icon: Video },
  { id: 'publish', label: 'Publish', icon: Share2 },
  { id: 'project', label: 'Project', icon: FolderOpen },
];

function loadSavedProject(): ProjectState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = deserializeProject(raw);
      if (parsed.ok) return parsed.project;
    }
  } catch {
    // ignore storage read errors
  }
  return createInitialProject();
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export default function App() {
  const [project, setProject] = useState<ProjectState>(() => loadSavedProject());
  const [activeTab, setActiveTab] = useState<SidebarTab>('rule');
  const [editTool, setEditTool] = useState<EditTool>('select');
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playAllActive, setPlayAllActive] = useState(false);
  const [cleanStage, setCleanStage] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    return localStorage.getItem(ONBOARDING_KEY) !== '1';
  });

  // Undo/Redo history for active segment scene/rule edits
  const [sceneHistory, setSceneHistory] = useState<HistoryState<Segment>>(() =>
    createHistory(project.segments[project.activeSegmentIndex] ?? project.segments[0])
  );

  // Audio & Recorder state
  const audioRef = useRef<StudioAudioEngine | null>(null);
  if (!audioRef.current) {
    audioRef.current = new StudioAudioEngine(project.audio);
  }
  const [bgMusicName, setBgMusicName] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingMode, setRecordingMode] = useState<'segment' | 'playlist' | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recorderError, setRecorderError] = useState<string | null>(null);
  const [lastRecordingInfo, setLastRecordingInfo] = useState<{
    filename: string;
    sizeKB: number;
    width: number;
    height: number;
    hasAudio: boolean;
  } | null>(null);

  const [autosaveStatus, setAutosaveStatus] = useState('Autosave ready');
  const [storageError, setStorageError] = useState<string | null>(null);

  const [telemetry, setTelemetry] = useState<SimTelemetry>({
    fps: 60,
    objectCount: 0,
    counterValue: 0,
    counterFormatted: '0',
    counterLabel: 'BALLS',
    elapsed: 0,
    arenaFilledPct: 0,
    paintClearedPct: 0,
    qualityLevel: 'full',
    capReached: false,
    finished: false,
    escapedCount: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<SimulationEngine | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartTimeRef = useRef<number>(0);
  const playAllRef = useRef(false);
  const recordingModeRef = useRef<'segment' | 'playlist' | null>(null);
  const projectRef = useRef(project);
  projectRef.current = project;
  playAllRef.current = playAllActive;
  recordingModeRef.current = recordingMode;

  // Interactive canvas drag state
  const dragRef = useRef<{
    kind: 'title' | 'counter' | 'arena' | 'object' | 'prop' | 'draw_wall' | null;
    id?: string;
  }>({ kind: null });

  const activeSegment =
    project.segments[project.activeSegmentIndex] ?? project.segments[0];

  const effectiveFormat: StageFormat =
    activeSegment.formatOverride === 'inherit'
      ? project.activeFormat
      : activeSegment.formatOverride;

  const stageDims = useMemo(
    () => getStageDimensions(effectiveFormat, project.customWidth, project.customHeight),
    [effectiveFormat, project.customWidth, project.customHeight]
  );

  const activeLayout: LayoutPreset = useMemo(() => {
    const candidate = project.layouts[project.activeLayoutId];
    if (candidate && candidate.format === effectiveFormat) return candidate;
    const match = Object.values(project.layouts).find((l) => l.format === effectiveFormat);
    return match ?? getDefaultLayoutForFormat(effectiveFormat);
  }, [project.layouts, project.activeLayoutId, effectiveFormat]);

  const audioCaptureSupported = useMemo(
    () => audioRef.current?.isAudioCaptureSupported() ?? false,
    []
  );

  // Autosave to localStorage on every change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, serializeProject(project));
      setAutosaveStatus(`Autosaved at ${new Date().toLocaleTimeString()}`);
      setStorageError(null);
    } catch (err) {
      setStorageError(
        `Autosave failed (browser storage full or restricted): ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }
  }, [project]);

  // Keep audio engine synced
  useEffect(() => {
    audioRef.current?.updateConfig(project.audio);
  }, [project.audio]);

  const stopRecording = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      mr.stop();
    }
    setIsRecording(false);
    setRecordingMode(null);
    setPlayAllActive(false);
  }, []);

  // Handle Segment Finish (auto-advance playlist with HARD CUTS ONLY, or auto-stop recording)
  const handleSegmentFinished = useCallback(() => {
    const proj = projectRef.current;
    const recMode = recordingModeRef.current;
    const isPlayAll = playAllRef.current;

    if (isPlayAll || recMode === 'playlist') {
      if (proj.activeSegmentIndex < proj.segments.length - 1) {
        const nextIdx = proj.activeSegmentIndex + 1;
        setProject((prev) => ({ ...prev, activeSegmentIndex: nextIdx }));
        // Simulation resets via effect and immediately continues playing (hard cut)
        setTimeout(() => {
          simRef.current?.setPlaying(true);
          setIsPlaying(true);
        }, 0);
        return;
      }
      // Reached end of full playlist
      setPlayAllActive(false);
      simRef.current?.setPlaying(false);
      setIsPlaying(false);
      if (recMode === 'playlist') {
        stopRecording();
      }
      return;
    }

    // Single segment mode
    simRef.current?.setPlaying(false);
    setIsPlaying(false);
    if (recMode === 'segment') {
      stopRecording();
    }
  }, [stopRecording]);

  // Mount persistent SimulationEngine ONCE
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !audioRef.current) return;

    const sim = new SimulationEngine(
      canvas,
      audioRef.current,
      activeSegment,
      project.template,
      effectiveFormat,
      project.customWidth,
      project.customHeight,
      activeLayout,
      {
        onTelemetry: (t) => setTelemetry(t),
        onSegmentFinished: () => handleSegmentFinished(),
      }
    );
    simRef.current = sim;
    sim.startLoop();

    // Expose lightweight programmatic handle for automated acceptance tests (zero UI impact)
    (window as unknown as Record<string, unknown>).__simStudio = {
      getTelemetry: () => sim.getTelemetry(),
      stepHeadless: (sec: number) => sim.stepHeadless(sec),
      reset: () => sim.resetSimulation(),
      setPlaying: (p: boolean) => {
        sim.setPlaying(p);
        setIsPlaying(p);
      },
      getProject: () => projectRef.current,
      loadProjectJson: (json: string) => {
        const res = deserializeProject(json);
        if (res.ok) {
          setProject(res.project);
          setSceneHistory(createHistory(res.project.segments[res.project.activeSegmentIndex] ?? res.project.segments[0]));
        }
        return res;
      },
      generateSplitThumbnail: (b: string, a: string) => sim.generateSplitThumbnailDataUrl(b, a),
      getCanvasDims: () => ({ width: canvas.width, height: canvas.height }),
      selectSegment: (idx: number) => {
        setProject((prev) => ({
          ...prev,
          activeSegmentIndex: Math.max(0, Math.min(prev.segments.length - 1, idx)),
        }));
      },
      setFormat: (fmt: StageFormat) => {
        setProject((prev) => ({ ...prev, activeFormat: fmt }));
      },
    };

    return () => {
      sim.destroy();
      simRef.current = null;
    };
    // Mount once cleanly; subsequent updates go through engine methods below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync format & layout changes WITHOUT rebuilding or losing the active simulation!
  useEffect(() => {
    simRef.current?.updateFormatAndLayout(
      effectiveFormat,
      project.customWidth,
      project.customHeight,
      activeLayout
    );
  }, [effectiveFormat, project.customWidth, project.customHeight, activeLayout]);

  // Sync template style updates live
  useEffect(() => {
    simRef.current?.updateTemplate(project.template);
  }, [project.template]);

  // Sync active segment changes (switches segment or live-updates params)
  const prevSegIdRef = useRef<string>(activeSegment.id);
  useEffect(() => {
    const switched = prevSegIdRef.current !== activeSegment.id;
    prevSegIdRef.current = activeSegment.id;
    simRef.current?.updateSegmentLive(activeSegment, switched);
    if (switched) {
      setSceneHistory(createHistory(activeSegment));
      setSelectedEntityId(null);
      if (playAllRef.current || recordingModeRef.current === 'playlist') {
        simRef.current?.setPlaying(true);
        setIsPlaying(true);
      }
    }
  }, [activeSegment]);

  // Sync selection visual
  useEffect(() => {
    if (simRef.current) {
      simRef.current.selectedEntityId = selectedEntityId;
      simRef.current.render();
    }
  }, [selectedEntityId]);

  // Sync Clean Stage mode
  useEffect(() => {
    simRef.current?.setCleanStage(cleanStage);
  }, [cleanStage]);

  // Recording elapsed timer
  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setRecordingSeconds((performance.now() - recordStartTimeRef.current) / 1000);
    }, 100);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  // Update active segment helper (with optional Undo push and simulation reset)
  const updateActiveSegment = useCallback(
    (updater: (seg: Segment) => Segment, pushUndo = false, resetSim = false) => {
      setProject((prev) => {
        const idx = prev.activeSegmentIndex;
        const current = prev.segments[idx];
        if (!current) return prev;
        const updated = updater(current);
        const nextSegments = prev.segments.map((s, i) => (i === idx ? updated : s));
        if (pushUndo) {
          setSceneHistory((h) => pushHistory(h, updated));
        }
        if (resetSim) {
          setTimeout(() => simRef.current?.updateSegmentLive(updated, true), 0);
        }
        return { ...prev, segments: nextSegments };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setSceneHistory((h) => {
      if (h.past.length === 0) return h;
      const next = undoHistory(h);
      setProject((prev) => ({
        ...prev,
        segments: prev.segments.map((s, i) =>
          i === prev.activeSegmentIndex ? structuredClone(next.present) : s
        ),
      }));
      setTimeout(() => simRef.current?.updateSegmentLive(next.present, true), 0);
      return next;
    });
  }, []);

  const handleRedo = useCallback(() => {
    setSceneHistory((h) => {
      if (h.future.length === 0) return h;
      const next = redoHistory(h);
      setProject((prev) => ({
        ...prev,
        segments: prev.segments.map((s, i) =>
          i === prev.activeSegmentIndex ? structuredClone(next.present) : s
        ),
      }));
      setTimeout(() => simRef.current?.updateSegmentLive(next.present, true), 0);
      return next;
    });
  }, []);

  const handleTogglePlay = useCallback(() => {
    const next = !isPlaying;
    setIsPlaying(next);
    simRef.current?.setPlaying(next);
  }, [isPlaying]);

  const handleRestart = useCallback(() => {
    simRef.current?.resetSimulation();
    if (isPlaying) {
      simRef.current?.setPlaying(true);
    }
  }, [isPlaying]);

  const handleCaptureFrame = useCallback(() => {
    const url = simRef.current?.captureFrameDataUrl();
    if (!url) return;
    const fmtTag = effectiveFormat.replace(':', 'x');
    downloadDataUrl(url, `sim-${fmtTag}-${activeSegment.number || '01'}-frame.png`);
  }, [effectiveFormat, activeSegment.number]);

  // Start WebM Recording (Segment or Full Playlist)
  const startRecording = useCallback(
    (mode: 'segment' | 'playlist') => {
      const canvas = canvasRef.current;
      const sim = simRef.current;
      if (!canvas || !sim) return;
      if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
        setRecorderError('MediaRecorder or canvas.captureStream is not supported in this browser.');
        return;
      }

      setRecorderError(null);
      setCleanStage(true);
      sim.setCleanStage(true);

      const videoStream = canvas.captureStream(60);
      const audioTracks = audioRef.current?.getRecordingAudioTracks() ?? [];
      const combinedStream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...audioTracks,
      ]);

      const preferredTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';

      try {
        const mr = new MediaRecorder(
          combinedStream,
          mimeType ? { mimeType, videoBitsPerSecond: 10_000_000 } : undefined
        );
        recordedChunksRef.current = [];
        mr.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            recordedChunksRef.current.push(ev.data);
          }
        };
        mr.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
          const fmtTag = effectiveFormat.replace(':', 'x');
          const seg = projectRef.current.segments[projectRef.current.activeSegmentIndex];
          const ruleSlug = sanitizeFilename(seg?.codedRuleId || seg?.presetId || 'custom');
          const filename =
            mode === 'playlist'
              ? `sim-${fmtTag}-full.webm`
              : `sim-${fmtTag}-${seg?.number || '01'}-${ruleSlug}.webm`;
          downloadBlob(blob, filename);
          setLastRecordingInfo({
            filename,
            sizeKB: Math.round(blob.size / 1024),
            width: canvas.width,
            height: canvas.height,
            hasAudio: audioTracks.length > 0,
          });
          setCleanStage(false);
          sim.setCleanStage(false);
        };

        mediaRecorderRef.current = mr;
        recordStartTimeRef.current = performance.now();
        setRecordingSeconds(0);
        setRecordingMode(mode);
        setIsRecording(true);

        if (mode === 'playlist') {
          setPlayAllActive(true);
          setProject((prev) => ({ ...prev, activeSegmentIndex: 0 }));
          setTimeout(() => {
            sim.resetSimulation();
            mr.start(250);
            sim.setPlaying(true);
            setIsPlaying(true);
          }, 50);
        } else {
          sim.resetSimulation();
          mr.start(250);
          sim.setPlaying(true);
          setIsPlaying(true);
        }
      } catch (err) {
        setRecorderError(
          `Recording failed to start: ${err instanceof Error ? err.message : String(err)}`
        );
        setCleanStage(false);
      }
    },
    [effectiveFormat]
  );

  // Global Keyboard Shortcuts (Section 12)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inField) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleRestart();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setProject((prev) => ({
          ...prev,
          activeFormat: prev.activeFormat === '16:9' ? '9:16' : '16:9',
        }));
      } else if (e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setCleanStage((c) => !c);
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCaptureFrame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleRestart, handleCaptureFrame, handleUndo, handleRedo]);

  // Interactive Canvas Mouse Handlers (Drag title/counter/arena/objects/props + Freehand Wall Draw + Eraser)
  const getStageCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { sx: 0, sy: 0, rx: 0, ry: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    const sim = simRef.current;
    const rx = sim ? (sx - sim.layout.arenaCenterX) / sim.layout.arenaRadius : 0;
    const ry = sim ? (sy - sim.layout.arenaCenterY) / sim.layout.arenaRadius : 0;
    return { sx, sy, rx, ry };
  };

  const onCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (cleanStage || !simRef.current) return;
    const { sx, sy, rx, ry } = getStageCoords(e);

    if (editTool === 'draw_wall') {
      dragRef.current = { kind: 'draw_wall' };
      simRef.current.draftPolyline = [{ rx, ry }];
      simRef.current.render();
      return;
    }

    if (editTool === 'erase_wall') {
      updateActiveSegment(
        (s) => ({
          ...s,
          scene: {
            ...s.scene,
            walls: s.scene.walls.filter(
              (w) => !w.points.some((p) => Math.hypot(p.rx - rx, p.ry - ry) < 0.14)
            ),
          },
        }),
        true,
        false
      );
      return;
    }

    const hit = simRef.current.hitTestStageElement(sx, sy);
    if (!hit) {
      setSelectedEntityId(null);
      return;
    }
    if (hit.kind === 'object' || hit.kind === 'prop') {
      setSelectedEntityId(hit.id);
      dragRef.current = { kind: hit.kind, id: hit.id };
    } else {
      dragRef.current = { kind: hit.kind };
    }
  };

  const onCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.kind || !simRef.current || !canvasRef.current) return;
    const { sx, sy, rx, ry } = getStageCoords(e);
    const nx = Math.max(0.02, Math.min(0.98, sx / canvasRef.current.width));
    const ny = Math.max(0.02, Math.min(0.98, sy / canvasRef.current.height));

    if (drag.kind === 'draw_wall') {
      const pts = simRef.current.draftPolyline;
      const last = pts[pts.length - 1];
      if (!last || Math.hypot(last.rx - rx, last.ry - ry) > 0.03) {
        pts.push({ rx, ry });
        simRef.current.render();
      }
      return;
    }

    if (drag.kind === 'title' || drag.kind === 'counter' || drag.kind === 'arena') {
      setProject((prev) => {
        const cur = prev.layouts[activeLayout.id] ?? activeLayout;
        const nextLayout: LayoutPreset = {
          ...cur,
          titlePos: drag.kind === 'title' ? { x: nx, y: ny } : cur.titlePos,
          counterPos: drag.kind === 'counter' ? { x: nx, y: ny } : cur.counterPos,
          arenaPos: drag.kind === 'arena' ? { x: nx, y: ny } : cur.arenaPos,
        };
        return {
          ...prev,
          activeLayoutId: nextLayout.id,
          layouts: { ...prev.layouts, [nextLayout.id]: nextLayout },
        };
      });
      return;
    }

    if (drag.kind === 'object' && drag.id) {
      updateActiveSegment(
        (s) => ({
          ...s,
          scene: {
            ...s.scene,
            objects: s.scene.objects.map((o) =>
              o.id === drag.id ? { ...o, rx, ry } : o
            ),
          },
        }),
        false,
        true
      );
    } else if (drag.kind === 'prop' && drag.id) {
      updateActiveSegment(
        (s) => ({
          ...s,
          scene: {
            ...s.scene,
            props: s.scene.props.map((p) => (p.id === drag.id ? { ...p, rx, ry } : p)),
          },
        }),
        false,
        true
      );
    }
  };

  const onCanvasMouseUp = () => {
    const drag = dragRef.current;
    if (drag.kind === 'draw_wall' && simRef.current) {
      const pts = [...simRef.current.draftPolyline];
      simRef.current.draftPolyline = [];
      if (pts.length >= 2) {
        updateActiveSegment(
          (s) => ({
            ...s,
            scene: {
              ...s.scene,
              walls: [
                ...s.scene.walls,
                {
                  id: `wall-${Date.now().toString(36)}`,
                  name: `WALL_${s.scene.walls.length + 1}`,
                  points: pts,
                  thickness: 0.035,
                  color: '#E2E8F0',
                },
              ],
            },
          }),
          true,
          false
        );
      }
    } else if (drag.kind === 'object' || drag.kind === 'prop') {
      // Push undo point after drag completes
      setSceneHistory((h) => pushHistory(h, activeSegment));
    }
    dragRef.current = { kind: null };
  };

  return (
    <div
      data-state={isPlaying ? 'playing' : 'paused'}
      className="h-screen w-screen flex flex-col bg-[#0B0D11] text-slate-100 overflow-hidden"
    >
      {/* Top Bar (Hidden in Clean Stage mode) */}
      {!cleanStage && (
        <TopBar
          projectName={project.name}
          activeFormat={effectiveFormat}
          customWidth={project.customWidth}
          customHeight={project.customHeight}
          isPlaying={isPlaying}
          isRecording={isRecording}
          recordingSeconds={recordingSeconds}
          cleanStage={cleanStage}
          telemetry={telemetry}
          onFormatChange={(fmt) =>
            setProject((prev) => {
              const targetLayout =
                Object.values(prev.layouts).find((l) => l.format === fmt) ??
                getDefaultLayoutForFormat(fmt);
              return {
                ...prev,
                activeFormat: fmt,
                activeLayoutId: targetLayout.id,
                layouts: { ...prev.layouts, [targetLayout.id]: targetLayout },
                segments: prev.segments.map((s, i) =>
                  i === prev.activeSegmentIndex ? { ...s, formatOverride: 'inherit' } : s
                ),
              };
            })
          }
          onCustomSizeChange={(w, h) =>
            setProject((prev) => ({ ...prev, customWidth: w, customHeight: h }))
          }
          onTogglePlay={handleTogglePlay}
          onRestart={handleRestart}
          onToggleCleanStage={() => setCleanStage((c) => !c)}
          onCaptureFrame={handleCaptureFrame}
          onOpenHelp={() => setShowOnboarding(true)}
        />
      )}

      {/* Main Studio Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Sidebar (Hidden in Clean Stage mode) */}
        {!cleanStage && (
          <aside className="w-[348px] shrink-0 bg-[#11141B] border-r border-[#222734] flex min-h-0">
            {/* Vertical Tab Rail */}
            <nav
              aria-label="Studio workspace tabs"
              className="w-[62px] shrink-0 bg-[#0D1016] border-r border-[#1E2330] py-2 flex flex-col items-center gap-1"
            >
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-12 py-2 rounded-md flex flex-col items-center gap-1 transition-colors ${
                      active
                        ? 'bg-[#FF2D2D] text-white'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-[#171C26]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[10px] font-medium leading-none">{t.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Active Panel Body */}
            <div className="flex-1 overflow-y-auto px-3.5 py-3.5 min-w-0">
              {activeTab === 'scene' && (
                <ScenePanel
                  segment={activeSegment}
                  editTool={editTool}
                  selectedEntityId={selectedEntityId}
                  canUndo={sceneHistory.past.length > 0}
                  canRedo={sceneHistory.future.length > 0}
                  telemetry={telemetry}
                  onSetEditTool={setEditTool}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onUpdateSegment={updateActiveSegment}
                  onSelectEntity={setSelectedEntityId}
                />
              )}

              {activeTab === 'rule' && (
                <RulePanel
                  segment={activeSegment}
                  userPresets={project.userPresets}
                  onApplyPreset={(preset) => {
                    const cloned = structuredClone(preset);
                    cloned.id = activeSegment.id;
                    cloned.number = activeSegment.number;
                    updateActiveSegment(() => cloned, true, true);
                  }}
                  onUpdateSegment={updateActiveSegment}
                />
              )}

              {activeTab === 'idea' && (
                <IdeaPanel
                  activeSegment={activeSegment}
                  onApplySegment={(jsonText) => {
                    try {
                      const parsed: unknown = JSON.parse(jsonText);
                      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                        return 'Segment JSON must be an object.';
                      }
                      const candidate = parsed as Record<string, unknown>;
                      const isObject = (value: unknown) =>
                        !!value && typeof value === 'object' && !Array.isArray(value);
                      const scene = isObject(candidate.scene)
                        ? (candidate.scene as Record<string, unknown>)
                        : null;
                      if (
                        typeof candidate.name !== 'string' ||
                        (candidate.ruleMode !== 'builder' && candidate.ruleMode !== 'coded') ||
                        !scene ||
                        !isObject(scene.arena) ||
                        !Array.isArray(scene.objects) ||
                        !Array.isArray(scene.props) ||
                        !Array.isArray(scene.walls) ||
                        !isObject(candidate.physics) ||
                        !isObject(candidate.visual) ||
                        !isObject(candidate.counter) ||
                        !Array.isArray(candidate.ruleBlocks) ||
                        !Array.isArray(candidate.endConditions) ||
                        !isObject(candidate.params) ||
                        typeof candidate.estimatedDuration !== 'number'
                      ) {
                        return 'Segment JSON is missing required fields. Copy a complete Segment object from the prompt.';
                      }
                      const res = deserializeProject(
                        JSON.stringify({
                          ...project,
                          segments: [candidate],
                          activeSegmentIndex: 0,
                        })
                      );
                      if (!res.ok) return res.error;

                      const current =
                        project.segments[project.activeSegmentIndex] ?? project.segments[0];
                      if (!current) return 'There is no active segment to replace.';
                      const generated = {
                        ...res.project.segments[0],
                        id: current.id,
                        presetId: current.presetId,
                        number: current.number,
                      };
                      const segments = project.segments.map((segment, index) =>
                        index === project.activeSegmentIndex ? generated : segment
                      );
                      setProject({ ...project, segments });
                      setSceneHistory(createHistory(generated));
                      return null;
                    } catch (error) {
                      return `Failed to parse Segment JSON: ${
                        error instanceof Error ? error.message : String(error)
                      }`;
                    }
                  }}
                />
              )}

              {activeTab === 'segment' && (
                <SegmentPanel
                  segment={activeSegment}
                  template={project.template}
                  activeFormat={effectiveFormat}
                  layouts={project.layouts}
                  activeLayoutId={activeLayout.id}
                  onUpdateSegment={updateActiveSegment}
                  onUpdateTemplate={(updater) =>
                    setProject((prev) => ({ ...prev, template: updater(prev.template) }))
                  }
                  onSelectLayout={(id) =>
                    setProject((prev) => ({ ...prev, activeLayoutId: id }))
                  }
                  onSaveLayoutPreset={(name) => {
                    const id = `layout-${Date.now().toString(36)}`;
                    const saved: LayoutPreset = {
                      ...structuredClone(activeLayout),
                      id,
                      name,
                      format: effectiveFormat,
                    };
                    setProject((prev) => ({
                      ...prev,
                      activeLayoutId: id,
                      layouts: { ...prev.layouts, [id]: saved },
                    }));
                  }}
                  onUpdateActiveLayout={(updater) =>
                    setProject((prev) => {
                      const next = updater(activeLayout);
                      return {
                        ...prev,
                        activeLayoutId: next.id,
                        layouts: { ...prev.layouts, [next.id]: next },
                      };
                    })
                  }
                />
              )}

              {activeTab === 'playlist' && (
                <PlaylistPanel
                  segments={project.segments}
                  activeIndex={project.activeSegmentIndex}
                  playAllActive={playAllActive}
                  onSelectSegment={(idx) =>
                    setProject((prev) => ({ ...prev, activeSegmentIndex: idx }))
                  }
                  onAddSegment={() => {
                    const templateSlot = structuredClone(MY_RULE_SLOTS[0]);
                    templateSlot.id = `seg-${Date.now().toString(36)}`;
                    templateSlot.number = String(project.segments.length + 1).padStart(2, '0');
                    setProject((prev) => ({
                      ...prev,
                      segments: [...prev.segments, templateSlot],
                      activeSegmentIndex: prev.segments.length,
                    }));
                  }}
                  onDuplicateSegment={(idx) => {
                    setProject((prev) => {
                      const copy = structuredClone(prev.segments[idx]);
                      copy.id = `seg-${Date.now().toString(36)}`;
                      const next = [...prev.segments];
                      next.splice(idx + 1, 0, copy);
                      return {
                        ...prev,
                        segments: next.map((s, i) => ({
                          ...s,
                          number: String(i + 1).padStart(2, '0'),
                        })),
                        activeSegmentIndex: idx + 1,
                      };
                    });
                  }}
                  onDeleteSegment={(idx) => {
                    setProject((prev) => {
                      if (prev.segments.length <= 1) return prev;
                      const next = prev.segments
                        .filter((_, i) => i !== idx)
                        .map((s, i) => ({ ...s, number: String(i + 1).padStart(2, '0') }));
                      return {
                        ...prev,
                        segments: next,
                        activeSegmentIndex: Math.min(prev.activeSegmentIndex, next.length - 1),
                      };
                    });
                  }}
                  onMoveSegment={(from, to) => {
                    setProject((prev) => {
                      const next = [...prev.segments];
                      const [moved] = next.splice(from, 1);
                      next.splice(to, 0, moved);
                      return {
                        ...prev,
                        segments: next.map((s, i) => ({
                          ...s,
                          number: String(i + 1).padStart(2, '0'),
                        })),
                        activeSegmentIndex: to,
                      };
                    });
                  }}
                  onLoadOriginal15={() => {
                    setProject((prev) => ({
                      ...prev,
                      activeFormat: '16:9',
                      segments: ORIGINAL_15_PRESETS.map((s) => structuredClone(s)),
                      activeSegmentIndex: 0,
                    }));
                  }}
                  onCreateShortsVersion={() => {
                    const layout9 = getDefaultLayoutForFormat('9:16');
                    setProject((prev) => ({
                      ...prev,
                      name: `${prev.name.replace(/\s*\(Shorts\)$/i, '')} (Shorts)`,
                      activeFormat: '9:16',
                      activeLayoutId: layout9.id,
                      layouts: { ...prev.layouts, [layout9.id]: layout9 },
                      segments: prev.segments.map((s) => ({
                        ...structuredClone(s),
                        id: `${s.id}-short-${Math.random().toString(36).slice(2, 5)}`,
                        formatOverride: '9:16',
                      })),
                      activeSegmentIndex: 0,
                    }));
                  }}
                  onPlayAll={() => {
                    setPlayAllActive(true);
                    setProject((prev) => ({ ...prev, activeSegmentIndex: 0 }));
                    setTimeout(() => {
                      simRef.current?.resetSimulation();
                      simRef.current?.setPlaying(true);
                      setIsPlaying(true);
                    }, 30);
                  }}
                  onStopPlayAll={() => {
                    setPlayAllActive(false);
                    simRef.current?.setPlaying(false);
                    setIsPlaying(false);
                  }}
                />
              )}

              {activeTab === 'audio' && (
                <AudioPanel
                  audio={project.audio}
                  audioCaptureSupported={audioCaptureSupported}
                  bgMusicName={bgMusicName}
                  telemetry={telemetry}
                  onUpdateAudio={(updater) =>
                    setProject((prev) => ({ ...prev, audio: updater(prev.audio) }))
                  }
                  onUploadBgMusic={async (file) => {
                    const res = await audioRef.current?.loadBackgroundMusic(file);
                    if (!res) return 'Audio engine unavailable.';
                    if (res.ok) {
                      setBgMusicName(res.name);
                      return null;
                    }
                    return res.error;
                  }}
                  onClearBgMusic={() => {
                    audioRef.current?.clearBgMusic();
                    setBgMusicName('');
                  }}
                />
              )}

              {activeTab === 'record' && (
                <RecordPanel
                  activeFormat={effectiveFormat}
                  stageWidth={stageDims.width}
                  stageHeight={stageDims.height}
                  segment={activeSegment}
                  telemetry={telemetry}
                  isRecording={isRecording}
                  recordingMode={recordingMode}
                  recordingSeconds={recordingSeconds}
                  audioCaptureSupported={audioCaptureSupported}
                  recorderError={recorderError}
                  lastRecordingInfo={lastRecordingInfo}
                  onStartRecordSegment={() => startRecording('segment')}
                  onStartRecordPlaylist={() => startRecording('playlist')}
                  onStopRecording={stopRecording}
                  onCaptureFrame={handleCaptureFrame}
                  onCaptureBeforeFrame={() => {
                    simRef.current?.captureBeforeSnapshot();
                  }}
                  onGenerateThumbnail={async (beforeLbl, afterLbl) => {
                    if (!simRef.current) return null;
                    return simRef.current.generateSplitThumbnailDataUrl(beforeLbl, afterLbl);
                  }}
                  onDownloadThumbnail={async (beforeLbl, afterLbl) => {
                    if (!simRef.current) return;
                    const url = await simRef.current.generateSplitThumbnailDataUrl(
                      beforeLbl,
                      afterLbl
                    );
                    const fmtTag = effectiveFormat.replace(':', 'x');
                    downloadDataUrl(
                      url,
                      `sim-${fmtTag}-${activeSegment.number || '01'}-thumbnail.png`
                    );
                  }}
                />
              )}

              {activeTab === 'publish' && (
                <PublishPanel
                  segments={project.segments}
                  publishing={project.publishing}
                  onUpdatePublishing={(updater) =>
                    setProject((prev) => ({
                      ...prev,
                      publishing: updater(prev.publishing),
                    }))
                  }
                />
              )}

              {activeTab === 'project' && (
                <ProjectPanel
                  projectName={project.name}
                  autosaveStatus={autosaveStatus}
                  storageError={storageError}
                  onRenameProject={(name) => setProject((prev) => ({ ...prev, name }))}
                  onSaveProjectJson={() => {
                    const blob = new Blob([serializeProject(project)], {
                      type: 'application/json',
                    });
                    downloadBlob(blob, `${sanitizeFilename(project.name)}.simstudio.json`);
                  }}
                  onLoadProjectJson={(jsonText) => {
                    const res = deserializeProject(jsonText);
                    if (!res.ok) return res.error;
                    setProject(res.project);
                    setSceneHistory(
                      createHistory(
                        res.project.segments[res.project.activeSegmentIndex] ??
                          res.project.segments[0]
                      )
                    );
                    return null;
                  }}
                  onSaveCurrentAsPreset={(name) => {
                    const saved: Segment = {
                      ...structuredClone(activeSegment),
                      id: `user-preset-${Date.now().toString(36)}`,
                      presetId: `user-preset-${Date.now().toString(36)}`,
                      name,
                    };
                    setProject((prev) => ({
                      ...prev,
                      userPresets: [...prev.userPresets, saved],
                    }));
                  }}
                  onNewProject={() => {
                    const fresh = createInitialProject();
                    setProject(fresh);
                    setSceneHistory(createHistory(fresh.segments[0]));
                    setIsPlaying(false);
                    simRef.current?.setPlaying(false);
                  }}
                />
              )}
            </div>
          </aside>
        )}

        {/* Stage Viewport Container */}
        <main className="flex-1 relative bg-[#07090C] flex items-center justify-center p-4 min-w-0 min-h-0 overflow-hidden">
          {cleanStage && (
            <div className="fixed top-3 right-3 z-40 flex items-center gap-2">
              {isRecording && (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="px-3 py-1.5 rounded bg-[#FF2D2D] text-white text-xs font-mono font-semibold"
                >
                  STOP REC ({recordingSeconds.toFixed(1)}s)
                </button>
              )}
              <button
                type="button"
                onClick={() => setCleanStage(false)}
                className="px-3 py-1.5 rounded bg-[#141821]/90 border border-[#2C3446] text-xs text-slate-200 hover:text-white"
              >
                Exit Clean Stage (H)
              </button>
            </div>
          )}

          {/* Stage Frame preserves exact aspect ratio while native canvas pixels stay 1920x1080 / 1080x1920 */}
          <div
            className="relative flex items-center justify-center w-full h-full"
            style={{ maxWidth: '100%', maxHeight: '100%' }}
          >
            <canvas
              ref={canvasRef}
              data-testid="sim-stage-canvas"
              data-format={effectiveFormat}
              data-counter={telemetry.counterValue}
              data-objects={telemetry.objectCount}
              onMouseDown={onCanvasMouseDown}
              onMouseMove={onCanvasMouseMove}
              onMouseUp={onCanvasMouseUp}
              onMouseLeave={onCanvasMouseUp}
              className="max-w-full max-h-full w-auto h-auto rounded border border-[#202634] bg-black shadow-2xl cursor-crosshair"
              style={{ aspectRatio: `${stageDims.width} / ${stageDims.height}` }}
            />
          </div>
        </main>
      </div>

      {/* First-Run 4-Step Onboarding Overlay */}
      <OnboardingOverlay
        open={showOnboarding}
        onClose={() => {
          setShowOnboarding(false);
          try {
            localStorage.setItem(ONBOARDING_KEY, '1');
          } catch {
            // ignore
          }
        }}
      />
    </div>
  );
}
