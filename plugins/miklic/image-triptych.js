(() => {
	if (typeof HTMLDialogElement === "undefined") return;

	for (const stage of document.querySelectorAll(".miklic-image-triptych, .observer-image-triptych")) {
		const images = stage.querySelectorAll(":scope > .wp-block-image > img");
		if (images.length !== 3) continue;

		const slot = document.createElement("div");
		slot.className = "miklic-triptych-slot";
		stage.before(slot);
		slot.append(stage);

		const responsiveImages = Array.from(images).filter(image => image.srcset);
		const displaySize = image => `${Math.ceil(image.getBoundingClientRect().width)}px`;
		let resizeObserver;
		let revision = 0;

		function keepImagesPainted() {
			if (resizeObserver || !responsiveImages.length) return;
			// Keep the grid's decoded candidates while the three columns are moving.
			for (const image of responsiveImages) image.sizes = displaySize(image);
			resizeObserver = new ResizeObserver(async () => {
				const update = ++revision;
				await Promise.allSettled(stage.getAnimations().map(animation => animation.finished));
				if (update !== revision) return;

				for (const image of responsiveImages) {
					const size = displaySize(image);
					if (image.sizes === size) continue;
					const candidate = new Image();
					candidate.sizes = size;
					candidate.srcset = image.srcset;
					candidate.src = image.src;
					candidate.decode().then(() => {
						if (update === revision) image.sizes = size;
					}, () => { /* Keep the displayed image if the upgrade fails. */ });
				}
			});
			resizeObserver.observe(stage);
		}

		const triggers = Array.from(images, image => {
			const preview = document.createElement("div");
			preview.className = "miklic-triptych-preview";
			const button = document.createElement("button");
			button.type = "button";
			button.className = "miklic-triptych-expand";
			button.addEventListener("click", keepImagesPainted, { once: true });
			const caption = image.parentElement.querySelector("figcaption");
			button.setAttribute("aria-label", `Enlarge all avatar filters from ${caption?.textContent || image.alt}`);
			button.innerHTML = window.miklicLightbox.expandIcon;
			image.before(preview);
			preview.append(image, button);
			return button;
		});

		window.miklicLightbox.mountImage({
			stage,
			slot,
			triggers,
			name: "Avatar filters",
			className: "miklic-triptych-dialog",
			resizeStage: true,
		});
	}
})();
