import { useRef, useState, type ChangeEvent, type DragEvent, type PointerEvent } from 'react';
import {
  Check,
  Crop,
  Film,
  ImagePlus,
  MapPin,
  Music2,
  Sliders,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { EXPLORE_CATEGORIES, IMAGE_FILTERS, QUICK_LOCATIONS } from '../lib/format';
import { useAppStore } from '../store/useAppStore';
import type { PostDTO, ReelDTO } from '../types';

interface DraftMedia {
  id: string;
  previewUrl: string;
  type: 'image' | 'video';
  filter: string;
  brightness: number;
  aspectRatio: '1:1' | '4:5' | '16:9' | '3:4';
  zoom: number;
  offsetX: number;
  offsetY: number;
}

function getAspectDimensions(ratio: DraftMedia['aspectRatio']): { w: number; h: number } {
  switch (ratio) {
    case '4:5':
      return { w: 1080, h: 1350 };
    case '3:4':
      return { w: 1080, h: 1440 };
    case '16:9':
      return { w: 1280, h: 720 };
    case '1:1':
    default:
      return { w: 1080, h: 1080 };
  }
}

async function renderCroppedFilteredImage(item: DraftMedia, isStory: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const dims = isStory ? { w: 1080, h: 1920 } : getAspectDimensions(item.aspectRatio);
      const canvas = document.createElement('canvas');
      canvas.width = dims.w;
      canvas.height = dims.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }

      const preset = IMAGE_FILTERS.find((f) => f.name === item.filter);
      const filterParts: string[] = [];
      if (preset && preset.cssFilter !== 'none') filterParts.push(preset.cssFilter);
      if (item.brightness !== 100) filterParts.push(`brightness(${item.brightness / 100})`);
      ctx.filter = filterParts.length > 0 ? filterParts.join(' ') : 'none';

      const scaleCover = Math.max(dims.w / img.width, dims.h / img.height);
      const totalScale = scaleCover * item.zoom;
      const drawW = img.width * totalScale;
      const drawH = img.height * totalScale;

      const maxPanX = Math.max(0, (drawW - dims.w) / 2);
      const maxPanY = Math.max(0, (drawH - dims.h) / 2);
      const dx = (dims.w - drawW) / 2 + (item.offsetX / 100) * maxPanX;
      const dy = (dims.h - drawH) / 2 + (item.offsetY / 100) * maxPanY;

      ctx.fillStyle = '#09090b';
      ctx.fillRect(0, 0, dims.w, dims.h);
      ctx.drawImage(img, dx, dy, drawW, drawH);

      resolve(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = () => reject(new Error('Rasmni yuklab bo‘lmadi'));
    img.src = item.previewUrl;
  });
}

async function captureVideoThumbnail(videoDataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = videoDataUrl;
    video.muted = true;
    video.playsInline = true;
    video.currentTime = 0.2;
    video.onloadeddata = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 1280;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve('');
        return;
      }
      ctx.drawImage(video, 0, 0, 720, 1280);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    video.onerror = () => resolve('');
  });
}

export function CreateStudioModal() {
  const user = useAppStore((s) => s.user);
  const mode = useAppStore((s) => s.createModalMode);
  const setCreateModalMode = useAppStore((s) => s.setCreateModalMode);
  const prependPost = useAppStore((s) => s.prependPost);
  const prependReel = useAppStore((s) => s.prependReel);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const fetchStories = useAppStore((s) => s.fetchStories);
  const showToast = useAppStore((s) => s.showToast);

  const [items, setItems] = useState<DraftMedia[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [audioName, setAudioName] = useState('');
  const [coverPreview, setCoverPreview] = useState<string>('');
  const [category, setCategory] = useState('Barchasi');
  const [editorTab, setEditorTab] = useState<'crop' | 'filter'>('crop');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const dragPanRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null
  );

  if (!mode) return null;

  const isStory = mode === 'story';
  const isReel = mode === 'reel';
  const singleMode = isStory || isReel;
  const activeItem = items[activeIndex];

  const closeAndReset = () => {
    setItems([]);
    setActiveIndex(0);
    setCaption('');
    setLocation('');
    setAudioName('');
    setCoverPreview('');
    setCategory('Barchasi');
    setCreateModalMode(null);
  };

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).slice(0, singleMode ? 1 : 10 - items.length);

    for (const file of files) {
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      if (isReel && !isVideo) {
        showToast('Reels uchun faqat video fayl tanlang');
        continue;
      }
      if (!isVideo && !isImage) continue;

      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result !== 'string') return;
        const dataUrl = reader.result;
        const newDraft: DraftMedia = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          previewUrl: dataUrl,
          type: isVideo ? 'video' : 'image',
          filter: 'Asl',
          brightness: 100,
          aspectRatio: '1:1',
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
        };
        setItems((prev) => (singleMode ? [newDraft] : [...prev, newDraft]));
        if (isReel && isVideo) {
          const thumb = await captureVideoThumbnail(dataUrl);
          if (thumb) setCoverPreview(thumb);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFiles(e.target.files);
    e.target.value = '';
  };

  const handleCoverChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setCoverPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    handleFiles(e.dataTransfer.files);
  };

  const updateActiveItem = (patch: Partial<DraftMedia>) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === activeIndex ? { ...item, ...patch } : item))
    );
  };

  const removeItem = (idx: number) => {
    setItems((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (activeIndex >= next.length) setActiveIndex(Math.max(0, next.length - 1));
      return next;
    });
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!activeItem || activeItem.type !== 'image' || activeItem.zoom <= 1) return;
    dragPanRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: activeItem.offsetX,
      origY: activeItem.offsetY,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragPanRef.current || !activeItem) return;
    const dx = ((e.clientX - dragPanRef.current.startX) / 140) * 100;
    const dy = ((e.clientY - dragPanRef.current.startY) / 140) * 100;
    updateActiveItem({
      offsetX: Math.max(-100, Math.min(100, dragPanRef.current.origX + dx)),
      offsetY: Math.max(-100, Math.min(100, dragPanRef.current.origY + dy)),
    });
  };

  const onPointerUp = () => {
    dragPanRef.current = null;
  };

  const handlePublish = async () => {
    if (items.length === 0 || uploading) return;
    setUploading(true);
    try {
      if (isReel) {
        const videoItem = items[0];
        const videoUpload = await apiFetch<{ url: string }>('/api/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl: videoItem.previewUrl }),
        });

        let thumbUrl = '/src/assets/images/story_night_sky_1796667583345.jpg';
        if (coverPreview) {
          const thumbUpload = await apiFetch<{ url: string }>('/api/upload', {
            method: 'POST',
            body: JSON.stringify({ dataUrl: coverPreview }),
          });
          thumbUrl = thumbUpload.url;
        }

        const res = await apiFetch<{ reel: ReelDTO }>('/api/reels', {
          method: 'POST',
          body: JSON.stringify({
            videoUrl: videoUpload.url,
            thumbnailUrl: thumbUrl,
            caption,
            audioName: audioName.trim() || `${user?.username || 'kadr'} · Asl audio`,
            category,
          }),
        });
        prependReel(res.reel);
        setActiveTab('reels');
        showToast('Yangi Reel yuklandi');
        closeAndReset();
        return;
      }

      const uploadedMedia: {
        url: string;
        type: 'image' | 'video';
        aspectRatio: DraftMedia['aspectRatio'];
        filter: string;
      }[] = [];

      for (const item of items) {
        const dataUrl =
          item.type === 'image'
            ? await renderCroppedFilteredImage(item, isStory)
            : item.previewUrl;

        const uploadRes = await apiFetch<{ url: string; type: 'image' | 'video' }>('/api/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl }),
        });

        uploadedMedia.push({
          url: uploadRes.url,
          type: uploadRes.type,
          aspectRatio: item.aspectRatio,
          filter: 'Asl',
        });
      }

      if (isStory) {
        await apiFetch('/api/stories', {
          method: 'POST',
          body: JSON.stringify({
            mediaUrl: uploadedMedia[0].url,
            mediaType: uploadedMedia[0].type,
            caption,
            filter: 'none',
          }),
        });
        await fetchStories();
        showToast('Hikoya 24 soatga joylandi');
      } else {
        const res = await apiFetch<{ post: PostDTO }>('/api/posts', {
          method: 'POST',
          body: JSON.stringify({
            media: uploadedMedia,
            caption,
            location,
            category,
          }),
        });
        prependPost(res.post);
        showToast('Yangi post joylandi');
      }
      closeAndReset();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Yuklashda xatolik');
    } finally {
      setUploading(false);
    }
  };

  const activeFilterCss = activeItem
    ? `${IMAGE_FILTERS.find((f) => f.name === activeItem.filter)?.cssFilter || 'none'} brightness(${
        activeItem.brightness / 100
      })`.replace('none ', '')
    : 'none';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 md:p-6"
      onClick={closeAndReset}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => setCreateModalMode('post')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mode === 'post'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Post
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateModalMode('story');
                if (items.length > 1) setItems((prev) => prev.slice(0, 1));
                setActiveIndex(0);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mode === 'story'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Hikoya (24s)
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateModalMode('reel');
                setItems([]);
                setCoverPreview('');
                setActiveIndex(0);
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                mode === 'reel'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Reels
            </button>
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => void handlePublish()}
                className="px-4 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {uploading
                  ? 'Yuklanmoqda...'
                  : isReel
                    ? 'Reel joylash'
                    : isStory
                      ? 'Hikoyani joylash'
                      : 'Ulashish'}
              </button>
            )}
            <button
              type="button"
              onClick={closeAndReset}
              className="p-1.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* File Inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept={isReel ? 'video/*' : 'image/*,video/*'}
          multiple={!singleMode}
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={coverInputRef}
          type="file"
          accept="image/*"
          onChange={handleCoverChange}
          className="hidden"
        />

        {items.length === 0 ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`flex-1 min-h-[380px] flex flex-col items-center justify-center p-8 text-center transition-colors ${
              dragActive ? 'bg-sky-50 dark:bg-sky-950/20' : ''
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-4 text-zinc-700 dark:text-zinc-300">
              <UploadCloud className="w-8 h-8" strokeWidth={1.6} />
            </div>
            <h3 className="text-lg font-semibold text-zinc-950 dark:text-white">
              {isReel
                ? 'Reels uchun qisqa video tanlang'
                : isStory
                  ? 'Hikoya uchun rasm yoki video tanlang'
                  : 'Rasm va videolarni bu yerga tashlang'}
            </h3>
            <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400 max-w-sm">
              {isReel
                ? 'MP4 yoki WebM formatdagi vertikal video yuklang, muqova va audio nomini belgilang.'
                : isStory
                  ? '9:16 formatda 24 soatlik hikoya sifatida avtomatik moslashtiriladi.'
                  : 'Karusel uchun bir nechta fayl tanlashingiz, kesishingiz va filtr qo‘shishingiz mumkin.'}
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-6 px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold cursor-pointer"
            >
              {isReel ? 'Video tanlash' : 'Qurilmadan tanlash'}
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto grid md:grid-cols-[1.25fr_1fr]">
            {/* Left: Preview */}
            <div className="bg-zinc-950 flex flex-col justify-between p-4 min-h-[340px]">
              <div className="flex-1 flex items-center justify-center overflow-hidden">
                {activeItem && (
                  <div
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerLeave={onPointerUp}
                    className={`relative overflow-hidden rounded-xl bg-black select-none ${
                      singleMode
                        ? 'aspect-[9/16] h-[390px]'
                        : activeItem.aspectRatio === '4:5'
                          ? 'aspect-[4/5] h-[360px]'
                          : activeItem.aspectRatio === '3:4'
                            ? 'aspect-[3/4] h-[360px]'
                            : activeItem.aspectRatio === '16:9'
                              ? 'aspect-video w-full max-w-[440px]'
                              : 'aspect-square h-[340px]'
                    } ${activeItem.zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  >
                    {activeItem.type === 'video' ? (
                      <video
                        src={activeItem.previewUrl}
                        controls
                        autoPlay
                        loop
                        muted
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={activeItem.previewUrl}
                        alt="Tahrirlanayotgan rasm"
                        draggable={false}
                        className="w-full h-full object-cover transition-transform duration-75"
                        style={{
                          filter: activeFilterCss,
                          transform: `scale(${activeItem.zoom}) translate(${
                            activeItem.offsetX * 0.25
                          }%, ${activeItem.offsetY * 0.25}%)`,
                        }}
                      />
                    )}
                  </div>
                )}
              </div>

              {!singleMode && (
                <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {items.map((it, idx) => (
                    <div
                      key={it.id}
                      onClick={() => setActiveIndex(idx)}
                      className={`relative w-14 h-14 rounded-lg overflow-hidden shrink-0 cursor-pointer border-2 ${
                        idx === activeIndex ? 'border-sky-500' : 'border-transparent opacity-70'
                      }`}
                    >
                      {it.type === 'video' ? (
                        <div className="w-full h-full bg-zinc-800 flex items-center justify-center text-white">
                          <Film className="w-5 h-5" />
                        </div>
                      ) : (
                        <img
                          src={it.previewUrl}
                          alt={`Slayd ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeItem(idx);
                        }}
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                        aria-label="Olib tashlash"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {items.length < 10 && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-14 h-14 rounded-lg border border-dashed border-zinc-700 hover:border-zinc-500 flex items-center justify-center text-zinc-400 hover:text-white shrink-0 cursor-pointer"
                      aria-label="Yana qo‘shish"
                    >
                      <ImagePlus className="w-5 h-5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right: Controls */}
            <div className="p-4 space-y-4 overflow-y-auto max-h-[520px]">
              {isReel && (
                <div className="space-y-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Muqova (Cover) rasmi
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-20 rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 shrink-0">
                        {coverPreview ? (
                          <img
                            src={coverPreview}
                            alt="Reel muqovasi"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-400">
                            <Film className="w-5 h-5" />
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer"
                      >
                        Boshqa muqova tanlash
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                      Audio / Musiqa nomi
                    </label>
                    <div className="relative">
                      <Music2 className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={audioName}
                        onChange={(e) => setAudioName(e.target.value)}
                        placeholder={`${user?.username || 'kadr'} · Asl audio`}
                        className="w-full h-10 pl-9 pr-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {activeItem?.type === 'image' && (
                <div className="space-y-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
                    <button
                      type="button"
                      onClick={() => setEditorTab('crop')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        editorTab === 'crop'
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-sm'
                          : 'text-zinc-500'
                      }`}
                    >
                      <Crop className="w-3.5 h-3.5" />
                      <span>Kesish</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorTab('filter')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        editorTab === 'filter'
                          ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-white shadow-sm'
                          : 'text-zinc-500'
                      }`}
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Filtrlar</span>
                    </button>
                  </div>

                  {editorTab === 'crop' ? (
                    <div className="space-y-3">
                      {!isStory && (
                        <div>
                          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                            Nisbat (Aspect ratio)
                          </label>
                          <div className="grid grid-cols-4 gap-1.5">
                            {(['1:1', '4:5', '3:4', '16:9'] as const).map((ratio) => (
                              <button
                                key={ratio}
                                type="button"
                                onClick={() => updateActiveItem({ aspectRatio: ratio })}
                                className={`py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                                  activeItem.aspectRatio === ratio
                                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400'
                                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                                }`}
                              >
                                {ratio}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div>
                        <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                          <span>Yaqinlashtirish (Zoom)</span>
                          <span className="tabular-nums">{activeItem.zoom.toFixed(1)}x</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={2.4}
                          step={0.05}
                          value={activeItem.zoom}
                          onChange={(e) =>
                            updateActiveItem({
                              zoom: Number(e.target.value),
                              offsetX: Number(e.target.value) === 1 ? 0 : activeItem.offsetX,
                              offsetY: Number(e.target.value) === 1 ? 0 : activeItem.offsetY,
                            })
                          }
                          className="w-full accent-sky-500"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-4 gap-2">
                        {IMAGE_FILTERS.map((f) => {
                          const selected = activeItem.filter === f.name;
                          return (
                            <button
                              key={f.name}
                              type="button"
                              onClick={() => updateActiveItem({ filter: f.name })}
                              className="text-center cursor-pointer group"
                            >
                              <div
                                className={`aspect-square rounded-lg overflow-hidden border-2 mb-1 ${
                                  selected
                                    ? 'border-sky-500'
                                    : 'border-transparent group-hover:border-zinc-300'
                                }`}
                              >
                                <img
                                  src={activeItem.previewUrl}
                                  alt={f.name}
                                  className="w-full h-full object-cover"
                                  style={{ filter: f.cssFilter }}
                                />
                              </div>
                              <span
                                className={`text-[11px] block truncate ${
                                  selected
                                    ? 'font-semibold text-sky-600 dark:text-sky-400'
                                    : 'text-zinc-500'
                                }`}
                              >
                                {f.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400 mb-1">
                          <span>Yorug‘lik</span>
                          <span className="tabular-nums">{activeItem.brightness}%</span>
                        </div>
                        <input
                          type="range"
                          min={70}
                          max={135}
                          value={activeItem.brightness}
                          onChange={(e) =>
                            updateActiveItem({ brightness: Number(e.target.value) })
                          }
                          className="w-full accent-sky-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  {isStory ? 'Hikoya matni (ixtiyoriy)' : 'Tavsif (Caption)'}
                </label>
                <textarea
                  rows={3}
                  maxLength={isStory ? 180 : 2200}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Taassurotlaringiz, #heshteg va @do‘stlaringizni yozing..."
                  className="w-full p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>

              {mode === 'post' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Joylashuv
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Shahar yoki manzil..."
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-white focus:outline-none"
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {QUICK_LOCATIONS.slice(0, 4).map((loc) => (
                      <button
                        key={loc}
                        type="button"
                        onClick={() => setLocation(loc)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer transition-colors ${
                          location === loc
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/30 text-sky-600 dark:text-sky-400'
                            : 'border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                        }`}
                      >
                        {loc}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!isStory && (
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Kategoriya
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {EXPLORE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer ${
                          category === cat
                            ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {category === cat && <Check className="w-3 h-3" />}
                        <span>{cat}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
