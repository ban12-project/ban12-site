'use client';

import { useLocale } from '@repo/i18n/client';
import { Badge } from '@repo/ui/components/badge';
import { Button } from '@repo/ui/components/button';
import {
  Cpu,
  Fish,
  Glasses,
  Pause,
  RotateCw,
  Sparkles,
  Swords,
  Timer,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import * as React from 'react';

import {
  giantBeat,
  type RendererBackendKind,
  SHARKLER_STAGES,
  type TransformationStage,
} from '#/components/sharkler-stages';

const View = dynamic(
  () => import('#/components/view').then((mod) => mod.View),
  { ssr: false },
);

const SharklerScene = dynamic(
  () => import('#/components/sharkler').then((mod) => mod.SharklerScene),
  { ssr: false },
);

function getNearestStage(progress: number): TransformationStage {
  let closest = SHARKLER_STAGES[0];
  let minDistance = Number.POSITIVE_INFINITY;

  for (const stage of SHARKLER_STAGES) {
    if (stage.progress === 1 && progress < 0.995) continue;
    const distance = Math.abs(stage.progress - progress);
    if (distance < minDistance) {
      minDistance = distance;
      closest = stage;
    }
  }

  return closest;
}

export default function HomeLanding() {
  const slashPending = React.useRef(false);
  const toolbar = React.useRef<HTMLDivElement>(null);
  const dock = React.useRef<HTMLDivElement>(null);
  const framing = React.useRef({ width: 0, height: 0, top: 0, bottom: 0 });
  const { locale } = useLocale();
  const isZh = locale === 'zh-CN';

  const [showGiant, setShowGiant] = React.useState(false);
  const [giantTarget, setGiantTarget] = React.useState(0);
  const [giantLive, setGiantLive] = React.useState(0);
  const [giantImmediate, setGiantImmediate] = React.useState(false);
  const giantCombat = giantTarget >= 0.5;
  const [targetProgress, setTargetProgress] = React.useState(0);
  const [liveProgress, setLiveProgress] = React.useState(0);
  const [scrubImmediate, setScrubImmediate] = React.useState(false);
  const [sharkDeployed, setSharkDeployed] = React.useState(false);
  const [gogglesOn, setGogglesOn] = React.useState(true);
  const [slashNonce, setSlashNonce] = React.useState(0);
  const [autoRotate, setAutoRotate] = React.useState(false);
  const [backend, setBackend] =
    React.useState<RendererBackendKind>('initializing');

  // Translations, the extra Super controls and the mobile address bar can all
  // change the available shot independently of the canvas aspect ratio.
  React.useLayoutEffect(() => {
    const row = toolbar.current;
    const panel = dock.current;
    const hud = row?.parentElement;
    if (!row || !panel || !hud) return;
    const measure = () => {
      const { width, height, top } = hud.getBoundingClientRect();
      framing.current = {
        width,
        height,
        top: row.getBoundingClientRect().bottom - top,
        bottom: panel.getBoundingClientRect().top - top,
      };
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of [hud, row, panel]) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const updateProgress = React.useCallback((progress: number) => {
    setLiveProgress(progress);
    if (progress >= 0.995 && slashPending.current) {
      slashPending.current = false;
      setSlashNonce((n) => n + 1);
    }
  }, []);

  const handleToggleMode = React.useCallback(() => {
    setSharkDeployed(false);
    slashPending.current = false;
    setScrubImmediate(false);
    setTargetProgress((prev) => (prev >= 0.5 ? 0 : 1));
  }, []);

  const handleSelectStage = React.useCallback((progress: number) => {
    if (progress < 1) setSharkDeployed(false);
    slashPending.current = false;
    setScrubImmediate(false);
    setTargetProgress(progress);
  }, []);

  const handleScrub = React.useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      slashPending.current = false;
      setScrubImmediate(true);
      const position = Number.parseFloat(event.target.value);
      if (position < 1) setSharkDeployed(false);
      setTargetProgress(position);
    },
    [],
  );

  const handleToggleGoggles = React.useCallback(() => {
    slashPending.current = false;
    if (targetProgress >= 0.25) {
      setScrubImmediate(false);
      setTargetProgress(0);
      setSharkDeployed(false);
      setGogglesOn(true);
      return;
    }
    setGogglesOn((prev) => !prev);
  }, [targetProgress]);

  const handleTriggerSlash = React.useCallback(() => {
    if (liveProgress >= 0.995 && targetProgress === 1) {
      setSlashNonce((n) => n + 1);
      return;
    }
    slashPending.current = true;
    setScrubImmediate(false);
    setTargetProgress(1);
  }, [liveProgress, targetProgress]);

  const activeStage = getNearestStage(liveProgress);
  const isSuperTarget = targetProgress >= 0.5;
  const isSuperActive = liveProgress >= 0.9;
  const progressPercent = Math.round(
    (showGiant ? giantLive : liveProgress) * 100,
  );

  const backendLabel = {
    webgpu: 'WebGPU + WGSL/TSL',
    webgl2: 'WebGL2 + TSL',
    initializing: isZh ? '正在初始化 3D 场景…' : 'Loading 3D scene…',
  }[backend];

  const ready = backend === 'webgpu' || backend === 'webgl2';
  const backendDotClass = ready
    ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]'
    : 'animate-pulse bg-cyan-400';

  return (
    <section className="relative h-full w-full overflow-hidden text-slate-100 select-none">
      {/* Oceanic sky-to-deep-sea backdrop behind the fixed R3F canvas (z-0 < canvas z-[1] < HUD z-10) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_72%_45%_at_47%_47%,#265775_0%,transparent_85%),linear-gradient(#04132a,#092942_30%,#112e4c_51%,#071d30_65%,#061626)]"
      />
      {/* Subtle ocean horizon shimmer behind the WebGPU viewport */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[42%] z-0 h-44 -translate-y-1/2 bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.16)_0%,rgba(14,165,233,0.05)_48%,transparent_75%)] blur-xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-0 h-32 bg-gradient-to-b from-slate-950/60 to-transparent"
      />

      {/* Full-bleed R3F v9 WebGPU View */}
      <View className="absolute inset-0 h-full w-full">
        <React.Suspense fallback={null}>
          <SharklerScene
            framing={framing}
            showGiant={showGiant}
            giantProgress={giantTarget}
            giantImmediate={giantImmediate}
            onGiantProgressChange={setGiantLive}
            targetProgress={targetProgress}
            immediate={scrubImmediate}
            sharkDeployed={sharkDeployed}
            gogglesOn={gogglesOn}
            slashNonce={slashNonce}
            autoRotate={autoRotate}
            onProgressChange={updateProgress}
            onToggleMode={handleToggleMode}
            onBackendDetected={setBackend}
          />
        </React.Suspense>
      </View>

      {/* Non-blocking HUD Layer */}
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-between gap-3 px-3 pt-20 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:pt-22 sm:pb-5 lg:px-7 lg:pt-24 lg:pb-7 [@media(max-height:520px)]:pt-16 [@media(max-height:520px)]:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {/* Top Row: Title + Backend Status + Orbit Hint */}
        <div
          ref={toolbar}
          className="flex shrink-0 flex-col gap-3 md:flex-row md:items-start md:justify-between"
        >
          <div className="max-w-lg">
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
              <fieldset
                aria-label={isZh ? '选择机体' : 'Select model'}
                className="flex rounded-full border border-cyan-400/35 bg-slate-950/80 p-0.5"
              >
                {[
                  { giant: false, name: isZh ? '鲨鱼辣椒' : 'Sharkler' },
                  { giant: true, name: isZh ? '鲨鱼巨人' : 'Tondemo-Jaws' },
                ].map(({ giant, name }) => (
                  <button
                    type="button"
                    key={name}
                    aria-pressed={showGiant === giant}
                    onClick={() => {
                      slashPending.current = false;
                      setShowGiant(giant);
                    }}
                    className="rounded-full px-3 py-1 text-xs font-semibold text-slate-300 aria-pressed:bg-cyan-300 aria-pressed:text-slate-950 max-[370px]:px-2"
                  >
                    {name}
                  </button>
                ))}
              </fieldset>

              <Badge
                variant="outline"
                className={`gap-1.5 border-white/15 bg-slate-950/75 text-slate-200 backdrop-blur-md ${!showGiant && isSuperActive ? 'max-sm:sr-only' : ''}`}
              >
                <span className={`size-2 rounded-full ${backendDotClass}`} />
                <Cpu className="size-3 text-slate-400" />
                <span
                  className={
                    ready
                      ? isZh
                        ? 'max-[370px]:sr-only'
                        : 'max-[410px]:sr-only'
                      : undefined
                  }
                >
                  {backendLabel}
                </span>
              </Badge>

              {!showGiant && isSuperActive && (
                <Badge
                  variant="destructive"
                  className="gap-1 bg-rose-600/90 text-white shadow-sm shadow-rose-500/40"
                >
                  <Timer className="size-3" />
                  {isZh ? '15分钟极限战力' : '15 MIN LIMIT'}
                </Badge>
              )}
            </div>

            <h1 className="sr-only text-slate-300/85 sm:not-sr-only sm:mt-1 sm:text-sm [@media(max-height:520px)]:sr-only">
              {isZh
                ? '《铁甲小宝》超级变换形态 · R3F v9 WebGPU + TSL 实时3D交互复刻'
                : 'B-Robo Kabutack · Super Change Interactive Replica powered by R3F v9 WebGPU & TSL'}
            </h1>
          </div>

          {/* Desktop Orbit Hint */}
          <div className="pointer-events-auto hidden flex-col items-end gap-2 md:flex [@media(max-height:520px)]:hidden">
            <div className="rounded-full border border-white/10 bg-slate-950/65 px-3 py-1 text-[11px] text-slate-300 backdrop-blur-md">
              {showGiant
                ? isZh
                  ? '拖拽旋转 · 滚轮缩放'
                  : 'Drag to orbit · Scroll to zoom'
                : isZh
                  ? '拖拽旋转 · 滚轮缩放 · 点击鲨鱼辣椒直接变形'
                  : 'Drag to orbit · Scroll to zoom · Click Sharkler to Super Change'}
            </div>
          </div>
        </div>

        {/* Bottom Control Dock */}
        <div
          ref={dock}
          className="pointer-events-auto mx-auto w-full max-w-4xl min-w-0 shrink-0 overflow-hidden rounded-2xl border border-white/12 bg-slate-950/80 p-3 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-4 [@media(max-height:520px)]:p-2"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between [@media(max-height:520px)]:flex-row [@media(max-height:520px)]:items-center">
            <div className="min-w-0 [@media(max-height:520px)_and_(max-width:767px)]:sr-only">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-cyan-300">
                  {showGiant ? 'TONDEMO-JAWS' : activeStage.code}
                </span>
                <span className="text-sm font-semibold text-white sm:text-base">
                  {showGiant
                    ? isZh
                      ? '鲨鱼巨人'
                      : 'Shark Giant'
                    : isZh
                      ? activeStage.titleZh
                      : activeStage.titleEn}
                </span>
                <span className="font-mono text-xs text-slate-400">
                  {progressPercent}%
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-300/85">
                {showGiant
                  ? isZh
                    ? giantBeat(giantLive).zh
                    : giantBeat(giantLive).en
                  : isZh
                    ? activeStage.subtitleZh
                    : activeStage.subtitleEn}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 max-[370px]:[&>button]:px-2 max-[370px]:[&>button]:text-xs [@media(max-height:520px)]:[&>button]:px-2 [@media(max-height:520px)]:[&>button]:text-xs">
              {showGiant && (
                <Button
                  type="button"
                  size="sm"
                  aria-pressed={giantCombat}
                  onClick={() => {
                    setGiantImmediate(false);
                    setGiantTarget(giantCombat ? 0 : 1);
                  }}
                >
                  <Sparkles className="size-3.5" />
                  {isZh ? '巨人战斗形态' : 'Giant battle mode'}
                </Button>
              )}
              {!showGiant && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleToggleMode}
                    className={
                      isSuperTarget
                        ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                        : 'bg-rose-600 text-white shadow-md shadow-rose-600/30 hover:bg-rose-500'
                    }
                  >
                    <Sparkles className="size-3.5" />
                    {isSuperTarget
                      ? isZh
                        ? '还原普通形态'
                        : 'Revert Normal'
                      : isZh
                        ? '超级变换形态!'
                        : 'Super Change!'}
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleToggleGoggles}
                    aria-pressed={gogglesOn && targetProgress < 0.25}
                    title={
                      isZh
                        ? '切换普通形态泳镜 (Samegane)'
                        : 'Toggle Normal Mode Samegane goggles'
                    }
                    className={
                      gogglesOn && targetProgress < 0.25
                        ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 hover:text-white'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 hover:text-white'
                    }
                  >
                    <Glasses className="size-3.5" />
                    {isZh ? '泳镜' : 'Goggles'}
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleTriggerSlash}
                    title={
                      isZh
                        ? '挥动鲨鱼神剑 (Fuka Hileizer)'
                        : 'Trigger Fuka Hileizer sword slash'
                    }
                    className="border-white/15 bg-white/5 text-slate-200 hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-200"
                  >
                    <Swords className="size-3.5" />
                    {isZh ? '鲨鱼神剑' : 'Slash'}
                  </Button>
                  {liveProgress >= 0.995 && targetProgress === 1 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 hover:text-white"
                      aria-pressed={sharkDeployed}
                      onClick={() => setSharkDeployed((value) => !value)}
                    >
                      <Fish className="size-3.5" />
                      {isZh
                        ? sharkDeployed
                          ? '收回小鲨鱼'
                          : '放出小鲨鱼'
                        : sharkDeployed
                          ? 'Recall shark'
                          : 'Release shark'}
                    </Button>
                  )}
                </>
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setAutoRotate((prev) => !prev)}
                aria-label={isZh ? '切换自动旋转' : 'Toggle auto-rotate'}
                title={isZh ? '自动旋转视角' : 'Auto-rotate view'}
                className={
                  autoRotate
                    ? 'bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 hover:text-cyan-200'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }
              >
                {autoRotate ? (
                  <Pause className="size-3.5" />
                ) : (
                  <RotateCw className="size-3.5" />
                )}
              </Button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">
              00%
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={
                showGiant
                  ? giantImmediate
                    ? giantTarget
                    : giantLive
                  : scrubImmediate
                    ? targetProgress
                    : liveProgress
              }
              onChange={
                showGiant
                  ? (e) => {
                      setGiantImmediate(true);
                      setGiantTarget(Number(e.target.value));
                    }
                  : handleScrub
              }
              aria-label={
                showGiant
                  ? isZh
                    ? '鲨鱼巨人双重超级变换进度'
                    : 'Giant Double Super Change progress'
                  : isZh
                    ? '鲨鱼辣椒超级变换进度滑块'
                    : 'Sharkler Super Change transformation scrubber'
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-800 accent-cyan-400"
            />
            <span className="hidden font-mono text-[11px] text-rose-400 sm:inline">
              100%
            </span>
          </div>

          {!showGiant && (
            <div className="mt-2.5 grid min-w-0 grid-cols-3 gap-1.5 sm:grid-cols-6 [@media(max-height:520px)]:grid-cols-6">
              {SHARKLER_STAGES.map((stage) => {
                const selected = activeStage.id === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    aria-label={isZh ? stage.titleZh : stage.titleEn}
                    onClick={() => handleSelectStage(stage.progress)}
                    className={`min-w-0 rounded-lg border px-2 py-1.5 text-left transition-colors ${
                      selected
                        ? 'border-cyan-400/60 bg-cyan-500/15 text-white'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <div className="truncate font-mono text-[10px] tracking-wider text-cyan-300 [@media(max-height:600px)]:hidden">
                      {stage.code}
                    </div>
                    <div className="truncate text-[11px] font-medium">
                      {isZh ? stage.titleZh : stage.titleEn}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
