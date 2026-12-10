(() => {
	if (typeof HTMLDialogElement === "undefined") return;

	for (const stage of document.querySelectorAll(".miklic-image-triptych, .observer-image-triptych")) {
		const images = stage.querySelectorAll(":scope > .wp-block-image > img");
		if (images.length !== 3) continue;

		const slot = document.createElement("div");
		slot.className = "miklic-triptych-slot";
		stage.before(slot);
		slot.append(stage);

		const triggers = Array.from(images, image => {
			const preview = document.createElement("div");
			preview.className = "miklic-triptych-preview";
			const button = document.createElement("button");
			button.type = "button";
			button.className = "miklic-triptych-expand";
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
