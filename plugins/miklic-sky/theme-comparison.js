(() => {
	async function mount(group) {
		const figures = group.querySelectorAll(":scope > figure.wp-block-image");
		if (figures.length !== 2) return;
		const [lightFigure, darkFigure] = figures;
		const light = lightFigure.querySelector("img");
		const dark = darkFigure.querySelector("img");
		if (!light || !dark) return;

		const aspect = image => {
			const width = Number(image.getAttribute("width")) || image.naturalWidth;
			const height = Number(image.getAttribute("height")) || image.naturalHeight;
			return width > 0 && height > 0 ? width / height : 0;
		};
		if (!aspect(light) || !aspect(dark)) {
			try {
				await Promise.all([light.decode(), dark.decode()]);
			} catch {
				return;
			}
		}
		const ratio = aspect(light);
		if (!ratio || Math.abs(ratio - aspect(dark)) > 0.001) return;

		const caption = lightFigure.querySelector("figcaption");
		const name = caption?.textContent.trim() || "Theme comparison";
		const slot = document.createElement("div");
		slot.className = "miklic-comparison-slot";
		slot.style.setProperty("--comparison-ratio", ratio);
		const stage = document.createElement("div");
		stage.className = "miklic-comparison-stage";
		stage.style.setProperty("--comparison-ratio", ratio);
		const angle = 10;
		const halfSlant = 50 * Math.tan(angle * Math.PI / 180) / ratio;
		const splitTravel = 100 + 2 * halfSlant;
		stage.style.setProperty("--comparison-angle", `${-angle}deg`);
		stage.style.setProperty("--comparison-slant", `${halfSlant}%`);
		stage.innerHTML = `
			<input class="miklic-comparison-range" type="range" min="0" max="100" value="50" step="1" dir="ltr" aria-label="Dark mode reveal">
			<span class="miklic-comparison-divider" aria-hidden="true"></span>
			<button type="button" class="miklic-comparison-expand">${window.miklicLightbox.expandIcon}</button>`;
		const range = stage.querySelector("input");
		const expand = stage.querySelector("button");
		expand.setAttribute("aria-label", `Enlarge ${name}`);
		light.classList.add("miklic-comparison-light");
		dark.classList.add("miklic-comparison-dark");
		dark.alt = "";
		stage.prepend(light, dark);
		slot.append(stage);
		lightFigure.insertBefore(slot, caption);
		darkFigure.hidden = true;

		function reveal(value) {
			const percent = Math.round(Math.min(100, Math.max(0, value)));
			range.valueAsNumber = percent;
			range.setAttribute("aria-valuetext", `${percent}% dark, ${100 - percent}% light`);
			// Move both tips beyond the edge so the endpoints show one theme in full.
			stage.style.setProperty("--comparison-split", `${percent / 100 * splitTravel - halfSlant}%`);
			stage.toggleAttribute("data-at-edge", percent === 0 || percent === 100);
		}

		function revealAt(event) {
			const { left, top, width, height } = stage.getBoundingClientRect();
			if (!width || !height) return;

			const x = (event.clientX - left) / width;
			if (x <= 0 || x >= 1) {
				reveal(x <= 0 ? 0 : 100);
				return;
			}

			const y = Math.min(1, Math.max(0, (event.clientY - top) / height));
			reveal((x * 100 + 2 * halfSlant * y) / splitTravel * 100);
		}

		let dragPointer = null;
		let pointerStart;
		let moved = false;
		stage.addEventListener("pointerdown", event => {
			if (event.button !== 0 || !event.isPrimary || event.target.closest("button")) return;
			dragPointer = event.pointerId;
			pointerStart = { x: event.clientX, y: event.clientY };
			moved = false;
			stage.setPointerCapture(event.pointerId);
			revealAt(event);
		});
		stage.addEventListener("pointermove", event => {
			if (event.target.closest("button")) return;
			if (event.pointerId === dragPointer && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 6) moved = true;
			if (event.pointerType === "mouse" || event.pointerId === dragPointer) revealAt(event);
		});
		stage.addEventListener("pointerleave", event => {
			if (event.pointerType !== "mouse") return;
			const { left, right } = stage.getBoundingClientRect();
			if (event.clientX <= left || event.clientX >= right) revealAt(event);
		});
		stage.addEventListener("lostpointercapture", () => {
			dragPointer = null;
		});
		stage.addEventListener("pointercancel", () => { moved = true; });
		range.addEventListener("input", () => reveal(range.valueAsNumber));
		reveal(50);

		const lightbox = window.miklicLightbox.mountImage({ stage, slot, trigger: expand, name, className: "miklic-comparison-dialog", closeLabel: "Close comparison" });
		stage.addEventListener("click", event => {
			if (event.target.closest("button") || !pointerStart) return;
			pointerStart = null;
			if (!moved) lightbox.open();
		});
	}

	if (typeof HTMLDialogElement !== "undefined") {
		for (const group of document.querySelectorAll(".wp-block-group.is-style-theme-comparison")) mount(group);
	}
})();
