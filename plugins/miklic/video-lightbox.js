(() => {
	const videos = document.querySelectorAll(".is-style-video-lightbox video[data-miklic-video-label]");
	if (!videos.length || typeof HTMLDialogElement === "undefined") return;

	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	const mobileLayout = matchMedia("(max-width: 781px)");
	const dialog = document.createElement("dialog");
	dialog.className = "miklic-video-dialog";
	dialog.id = "miklic-video-dialog";
	dialog.innerHTML = `
		<div class="miklic-video-scrim" aria-hidden="true"></div>
		<button type="button" class="miklic-video-close" aria-label="Close" autofocus>
			<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
				<path fill="currentColor" d="m13.06 12 6.47-6.47-1.06-1.06L12 10.94 5.53 4.47 4.47 5.53 10.94 12l-6.47 6.47 1.06 1.06L12 13.06l6.47 6.47 1.06-1.06L13.06 12Z"/>
			</svg>
		</button>
		<figure class="wp-block-video"><button type="button" class="miklic-video-play" hidden>Play</button></figure>`;
	const stage = dialog.querySelector("figure");
	const play = stage.querySelector(".miklic-video-play");
	const scrim = dialog.querySelector(".miklic-video-scrim");
	const motion = window.miklicLightbox.createMotion(stage, scrim, { preserveAspectRatio: true });
	document.body.append(dialog);
	let active;

	const resumeTimes = new WeakMap();
	const posters = new WeakMap();

	// The native poster can disappear as soon as play() starts, before the decoder paints.
	function preparePoster(video) {
		const image = new Image();
		image.className = "miklic-video-poster";
		image.alt = "";
		image.hidden = true;
		video.after(image);
		let frame;
		let paint;

		function reveal() {
			if (frame !== undefined) video.cancelVideoFrameCallback(frame);
			frame = undefined;
			cancelAnimationFrame(paint);
			video.removeEventListener("loadeddata", afterPaint);
			image.hidden = true;
		}

		function afterPaint() {
			paint = requestAnimationFrame(() => { paint = requestAnimationFrame(reveal); });
		}

		function show() {
			reveal();
			if (image.src !== video.poster) image.src = video.poster;
			image.hidden = false;
		}

		function untilFirstFrame() {
			show();
			if (video.requestVideoFrameCallback) {
				// Let the submitted frame reach the screen before uncovering the player.
				frame = video.requestVideoFrameCallback(() => { paint = requestAnimationFrame(reveal); });
			} else if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
				afterPaint();
			} else {
				video.addEventListener("loadeddata", afterPaint, { once: true });
			}
		}

		video.addEventListener("error", reveal);
		return { image, show, untilFirstFrame };
	}

	function releaseSource(video) {
		if (!video.dataset.miklicSrc || !video.hasAttribute("src")) return;
		resumeTimes.set(video, video.currentTime);
		video.pause();
		video.removeAttribute("src");
		video.load();
		posters.get(video)?.show();
	}

	function useSource(video, url) {
		if (!url || video.getAttribute("src") === url) return;
		const time = video.hasAttribute("src") ? video.currentTime : resumeTimes.get(video);
		video.src = url;
		if (time > 0) video.currentTime = time;
		posters.get(video)?.untilFirstFrame();
	}

	const textSizes = document.querySelector(".tumblr-portfolio #text-sizes video[data-miklic-start-in-view]");
	const palettes = textSizes?.closest(".wp-block-columns")?.querySelector('video[data-miklic-src$="/dashboard-palettes.mp4"]');
	const inView = new Set();
	let palettesStartedAt;
	let textSizesTimer;

	function leaveGridView(video) {
		inView.delete(video);
		if (video === palettes) palettesStartedAt = undefined;
		if (video === textSizes) clearTimeout(textSizesTimer);
	}

	function playPreview(video) {
		const mobilePreview = mobileLayout.matches && video.dataset.miklicMobilePreviewSrc;
		useSource(video, mobilePreview || video.dataset.miklicPreviewSrc || video.dataset.miklicSrc);
		video.play().then(() => {
			if (video === palettes && inView.has(video) && palettesStartedAt === undefined) {
				palettesStartedAt = performance.now();
				updateTextSizes();
			}
		}).catch(() => {});
	}

	function updateTextSizes() {
		clearTimeout(textSizesTimer);
		if (!inView.has(textSizes) || active || reducedMotion.matches || !textSizes.paused) return;
		if (inView.has(palettes) && !palettes.error) {
			if (palettesStartedAt === undefined) return;
			const remaining = palettesStartedAt + 5000 - performance.now();
			if (remaining > 0) {
				textSizesTimer = setTimeout(updateTextSizes, remaining);
				return;
			}
		}
		playPreview(textSizes);
	}

	palettes?.addEventListener("error", updateTextSizes);

	const threshold = 0.55;
	const observer = new IntersectionObserver(entries => {
		for (const { target: video, intersectionRatio } of entries) {
			if (active?.video === video || reducedMotion.matches) continue;
			if (intersectionRatio >= threshold) {
				inView.add(video);
				if (video !== textSizes) playPreview(video);
			} else {
				leaveGridView(video);
				video.pause();
			}
		}
		updateTextSizes();
	}, { threshold });

	// Keep the same media element, including its current time, tracks and volume.
	function movePlayer(video, parent, before = null) {
		const wasPlaying = !video.paused;
		if (parent.moveBefore) parent.moveBefore(video, before);
		else parent.insertBefore(video, before);
		const poster = posters.get(video);
		if (poster) video.after(poster.image);
		if (wasPlaying && video.paused) video.play().catch(() => {});
	}

	for (const video of videos) {
		const previewControls = video.controls;
		const preview = document.createElement("div");
		preview.className = "miklic-video-preview";
		const trigger = document.createElement("button");
		trigger.type = "button";
		trigger.className = "miklic-video-expand";
		trigger.setAttribute("aria-haspopup", "dialog");
		trigger.setAttribute("aria-controls", dialog.id);
		trigger.setAttribute("aria-label", `Enlarge ${video.dataset.miklicVideoLabel}`);
		trigger.innerHTML = window.miklicLightbox.expandIcon;
		video.before(preview);
		movePlayer(video, preview);
		preview.append(trigger);
		if (video.poster) {
			const poster = preparePoster(video);
			posters.set(video, poster);
			if (!video.dataset.miklicSrc && video.paused && !video.currentTime) {
				video.addEventListener("play", poster.untilFirstFrame, { once: true });
			}
		}

		function updatePreview() {
			if (video.parentNode !== preview) return;
			video.controls = previewControls && !reducedMotion.matches;
			if (reducedMotion.matches) {
				observer.unobserve(video);
				leaveGridView(video);
				video.pause();
				releaseSource(video);
			} else if (video.hasAttribute("data-miklic-start-in-view")) {
				observer.observe(video);
			}
		}

		updatePreview();
		reducedMotion.addEventListener("change", updatePreview);

		trigger.addEventListener("click", () => {
			if (active) return;
			const bounds = video.getBoundingClientRect();
			// Switching sources can temporarily reset a video's intrinsic size to 300 × 150.
			const hasDimensions = video.width > 0 && video.height > 0;
			const width = hasDimensions ? video.width : video.videoWidth;
			const height = hasDimensions ? video.height : video.videoHeight;
			const ratio = width && height ? width / height : bounds.width / bounds.height;
			stage.style.setProperty("--miklic-video-ratio", ratio);
			stage.style.setProperty("--miklic-video-width", width ? `${width}px` : "100vw");
			preview.style.aspectRatio = `${bounds.width} / ${bounds.height}`;
			observer.unobserve(video);
			active = { video, preview, trigger, updatePreview };
			dialog.setAttribute("aria-label", video.dataset.miklicVideoLabel);
			dialog.showModal();
			const deferPlay = reducedMotion.matches && Boolean(video.dataset.miklicSrc);
			const shouldPlay = !reducedMotion.matches && (!video.paused || (video === textSizes && inView.has(video)));
			leaveGridView(video);
			if (reducedMotion.matches) video.pause();
			if (deferPlay) releaseSource(video);
			else useSource(video, video.dataset.miklicSrc);
			play.hidden = !deferPlay;
			video.controls = !deferPlay;
			movePlayer(video, stage, play);
			if (shouldPlay) video.play().catch(() => {});
			motion.openFrom(bounds);
		});
	}

	function closePlayer() {
		if (!active || active.closing) return;
		active.closing = true;
		motion.closeTo(active.preview.getBoundingClientRect(), restorePlayer);
	}

	function restorePlayer() {
		const { video, preview, trigger, updatePreview } = active;
		if (video === textSizes) video.pause();
		if (reducedMotion.matches || video.dataset.miklicPreviewSrc || video.dataset.miklicMobilePreviewSrc) releaseSource(video);
		play.hidden = true;
		movePlayer(video, preview, trigger);
		preview.style.removeProperty("aspect-ratio");
		dialog.close();
		trigger.focus({ preventScroll: true });
		active = null;
		updatePreview();
	}

	play.addEventListener("click", () => {
		const video = active.video;
		useSource(video, video.dataset.miklicSrc);
		play.hidden = true;
		video.controls = true;
		video.focus({ preventScroll: true });
		video.play().catch(() => {});
	});

	dialog.querySelector(".miklic-video-close").addEventListener("click", closePlayer);
	dialog.addEventListener("cancel", event => {
		event.preventDefault();
		closePlayer();
	});
	let pressedBackdrop = false;
	dialog.addEventListener("pointerdown", event => { pressedBackdrop = event.target === dialog; });
	dialog.addEventListener("click", event => {
		if (pressedBackdrop && event.target === dialog) closePlayer();
	});
})();
