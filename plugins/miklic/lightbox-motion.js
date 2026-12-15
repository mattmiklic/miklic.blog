(() => {
	const timing = { duration: 400, easing: "ease" };
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

	function canAnimate(bounds, stageBounds) {
		return !reducedMotion.matches && bounds.width && bounds.height && stageBounds.width && stageBounds.height;
	}

	function createMotion(stage, scrim, { preserveAspectRatio = false, resizeStage = false } = {}) {
		let zoom;
		let fade;

		function keyframeFrom(bounds, stageBounds) {
			if (resizeStage) {
				// Resize the grid so its internal gaps stay fixed during the transition.
				return {
					inlineSize: `${bounds.width}px`,
					left: `${bounds.left}px`,
					top: `${bounds.top}px`,
					translate: "none",
				};
			}

			const stageZoom = Number(getComputedStyle(stage).zoom) || 1;
			const x = (bounds.left - stageBounds.left) / stageZoom;
			const y = (bounds.top - stageBounds.top) / stageZoom;
			const scaleX = bounds.width / stageBounds.width;
			const scaleY = preserveAspectRatio ? scaleX : bounds.height / stageBounds.height;
			return { transform: `translate(${x}px, ${y}px) scale(${scaleX}, ${scaleY})` };
		}

		return {
			openFrom(bounds) {
				const stageBounds = stage.getBoundingClientRect();
				if (!canAnimate(bounds, stageBounds)) return;
				const end = resizeStage ? keyframeFrom(stageBounds, stageBounds) : { transform: "none" };
				zoom = stage.animate([keyframeFrom(bounds, stageBounds), end], timing);
				fade = scrim.animate([{ opacity: 0 }, { opacity: 1 }], timing);
			},
			closeTo(bounds, finish) {
				// Start from the visible frame if closing interrupts the opening.
				const visibleBounds = stage.getBoundingClientRect();
				const scrimOpacity = getComputedStyle(scrim).opacity;
				zoom?.cancel();
				fade?.cancel();

				const stageBounds = stage.getBoundingClientRect();
				if (!canAnimate(bounds, stageBounds)) {
					finish();
					return;
				}

				zoom = stage.animate([
					keyframeFrom(visibleBounds, stageBounds),
					keyframeFrom(bounds, stageBounds),
				], timing);
				fade = scrim.animate([{ opacity: scrimOpacity }, { opacity: 0 }], timing);
				zoom.finished.then(finish, finish);
			},
		};
	}

	function mountImage({ stage, slot, trigger, triggers = [trigger], name, className, closeLabel = "Close", preserveAspectRatio = false, fitToViewport = false, resizeStage = false }) {
		const dialog = document.createElement("dialog");
		dialog.className = `miklic-image-dialog ${className}`;
		dialog.setAttribute("aria-label", name);
		dialog.innerHTML = `
			<div class="miklic-image-scrim" aria-hidden="true"></div>
			<button type="button" class="miklic-image-close" autofocus>
				<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
					<path fill="currentColor" d="m13.06 12 6.47-6.47-1.06-1.06L12 10.94 5.53 4.47 4.47 5.53 10.94 12l-6.47 6.47 1.06 1.06L12 13.06l6.47 6.47 1.06-1.06L13.06 12Z"/>
				</svg>
			</button>`;
		const closeButton = dialog.querySelector("button");
		closeButton.setAttribute("aria-label", closeLabel);
		const motion = createMotion(stage, dialog.querySelector(".miklic-image-scrim"), { preserveAspectRatio, resizeStage });
		document.body.append(dialog);
		let activeTrigger;
		let closing = false;
		let sourceSize;

		function fitStage() {
			if (!dialog.open) return;
			const style = getComputedStyle(dialog);
			const width = dialog.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
			const height = dialog.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
			const scale = Math.min(1, width / sourceSize.width, height / sourceSize.height);
			dialog.style.setProperty("--miklic-lightbox-scale", scale);
		}

		if (fitToViewport) new ResizeObserver(fitStage).observe(dialog);

		function open(source = triggers[0]) {
			if (dialog.open) return;
			activeTrigger = source;
			const bounds = stage.getBoundingClientRect();
			if (fitToViewport) {
				// Preserve the preview's layout width before removing its CSS zoom.
				const previewZoom = Number(getComputedStyle(stage).zoom) || 1;
				sourceSize = { width: bounds.width / previewZoom, height: bounds.height / previewZoom };
				dialog.style.setProperty("--miklic-lightbox-source-width", `${sourceSize.width}px`);
			}
			slot.style.blockSize = `${slot.getBoundingClientRect().height}px`;
			dialog.append(stage);
			dialog.showModal();
			if (fitToViewport) fitStage();
			motion.openFrom(bounds);
		}

		function close() {
			if (closing) return;
			closing = true;
			motion.closeTo(slot.getBoundingClientRect(), () => {
				slot.append(stage);
				slot.style.removeProperty("block-size");
				dialog.close();
				activeTrigger.focus({ preventScroll: true });
				closing = false;
			});
		}

		for (const button of triggers) {
			button.setAttribute("aria-haspopup", "dialog");
			button.addEventListener("click", () => open(button));
		}
		closeButton.addEventListener("click", close);
		dialog.addEventListener("cancel", event => {
			event.preventDefault();
			close();
		});
		let pressedBackdrop = false;
		dialog.addEventListener("pointerdown", event => { pressedBackdrop = event.target === dialog; });
		dialog.addEventListener("click", event => {
			if (pressedBackdrop && event.target === dialog) close();
			else if (stage.matches(".wp-block-gallery") && event.target.matches("img:not(a img)")) close();
		});
		return { open };
	}

	window.miklicLightbox = {
		createMotion,
		mountImage,
		expandIcon: `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
			<path fill="currentColor" d="M2 0a2 2 0 0 0-2 2v2h1.5V2a.5.5 0 0 1 .5-.5h2V0H2Zm2 10.5H2a.5.5 0 0 1-.5-.5V8H0v2a2 2 0 0 0 2 2h2v-1.5ZM8 12v-1.5h2a.5.5 0 0 0 .5-.5V8H12v2a2 2 0 0 1-2 2H8Zm2-12a2 2 0 0 1 2 2v2h-1.5V2a.5.5 0 0 0-.5-.5H8V0h2Z"/>
		</svg>`,
	};
})();
