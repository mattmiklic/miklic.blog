(() => {
	const root = document.documentElement;
	const isFrontEnd = document.body?.classList.contains("miklic");
	if (!isFrontEnd && window.frameElement?.name !== "editor-canvas") return;

	// Keep responsive CDN sources on standard displays and when saving data.
	if (isFrontEnd && !navigator.connection?.saveData) {
		const hdr = matchMedia("(dynamic-range: high)");
		for (const image of document.querySelectorAll("img[data-miklic-hdr]")) {
			const sources = image.getAttribute("srcset");
			function updateSource() {
				if (hdr.matches) image.srcset = image.dataset.miklicHdr + " 1x";
				else if (sources) image.srcset = sources;
				else image.removeAttribute("srcset");
			}
			if (hdr.matches) updateSource();
			hdr.addEventListener("change", updateSource);
		}
	}

	if (isFrontEnd) {
		for (const image of document.querySelectorAll(".wp-site-blocks :is(.wp-block-image, .wp-block-post-featured-image) img")) {
			if (image.complete) continue;
			// Core restores the original class list when the lightbox closes.
			image.setAttribute("data-miklic-loading", "");
			function clearPlaceholder() {
				image.removeAttribute("data-miklic-loading");
				image.removeEventListener("load", clearPlaceholder);
				image.removeEventListener("error", clearPlaceholder);
			}
			image.addEventListener("load", clearPlaceholder);
			image.addEventListener("error", clearPlaceholder);
		}
	}

	if (isFrontEnd && !CSS.supports("field-sizing", "content")) {
		const comment = document.querySelector("#commentform textarea#comment");
		if (comment) {
			function fitComment() {
				comment.style.blockSize = "0px";
				const borderSize = comment.offsetHeight - comment.clientHeight;
				comment.style.blockSize = `${comment.scrollHeight + borderSize}px`;
			}

			fitComment();
			comment.addEventListener("input", fitComment);
			window.addEventListener("resize", fitComment);
			window.addEventListener("pageshow", fitComment);
			document.fonts?.ready.then(fitComment);
		}
	}

	const minuteMs = 60_000;
	const minutesPerDay = 24 * 60;
	const cycleStepMs = minuteMs / minutesPerDay;

	function displayTime(hour, minute) {
		return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
	}

	function parseTime(value) {
		const match = value?.match(/^([01]?[0-9]|2[0-3]):([0-5][0-9])$/);
		return match ? [Number(match[1]), Number(match[2])] : null;
	}

	function formatTime(hour, minute) {
		return [hour, minute].map((part) => String(part).padStart(2, "0")).join(":");
	}

	const previewKey = "miklic-sky-preview";
	let preview = isFrontEnd ? readPreview() : null;

	function readStoredTime() {
		try {
			return parseTime(window.sessionStorage.getItem(previewKey));
		} catch {
			return null;
		}
	}

	function linkedSkyTime() {
		return new URLSearchParams(window.location.search).get("sky-time");
	}

	function readPreview() {
		const linkedTime = linkedSkyTime();
		if (linkedTime === "sunrise") return null;
		return parseTime(linkedTime) ?? readStoredTime();
	}

	function storeTime(value) {
		try {
			window.sessionStorage.setItem(previewKey, value);
			return true;
		} catch {
			return false;
		}
	}

	// Local hour, zenith, mid-sky, and horizon from the Blue Ridge sky study.
	const sky = [
		[0, "#080e1e", "#111c33", "#263450"],
		[3.5, "#0b1329", "#172744", "#334160"],
		[4.75, "#182c4d", "#4c547d", "#8e7590"],
		[5.5, "#263d65", "#7c7093", "#e9a38c"],
		[6.25, "#456a98", "#a299b1", "#f5bd85"],
		[7.5, "#3578b6", "#84acd0", "#f9e1bc"],
		[9.5, "#266ab2", "#669fd1", "#c3dded"],
		[12, "#16589e", "#4b95ce", "#b1d9ee"],
		[15, "#2263a7", "#5599cb", "#bad9e7"],
		[17, "#376fa6", "#81abc7", "#ead8af"],
		[18.25, "#395c8b", "#9a91a3", "#f3be82"],
		[19, "#293f6f", "#796b92", "#e69172"],
		[19.75, "#172a4d", "#524c73", "#ab6880"],
		[20.5, "#111e3d", "#2d416d", "#6c6387"],
		[21.75, "#0a142a", "#182947", "#374867"],
	];
	sky.push([24, ...sky[0].slice(1)]);

	const clockBlock = document.querySelector(".miklic-clock, .miklic-sky-clock, .observer-sky-clock");
	const time = document.createElement("time");
	clockBlock?.replaceChildren(time);

	const units = [
		"zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
		"ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
		"seventeen", "eighteen", "nineteen",
	];
	const tens = ["", "", "twenty", "thirty", "forty", "fifty"];

	function numberInWords(number) {
		if (number < 20) return units[number];
		const ones = number % 10;
		const decade = tens[Math.floor(number / 10)];
		return ones ? `${decade}-${units[ones]}` : decade;
	}

	function timeInWords(hour, minute) {
		const currentHour = units[hour % 12 || 12];
		if (minute === 0) {
			if (hour === 0) return "midnight";
			if (hour === 12) return "noon";
			return `${currentHour} o’clock`;
		}
		if (minute === 30) return `half past ${currentHour}`;
		if (minute % 5 === 0) {
			const untilNextHour = minute > 30;
			const count = untilNextHour ? 60 - minute : minute;
			const amount = count === 15 ? "a quarter" : numberInWords(count);
			const nextHour = units[(hour + 1) % 12 || 12];
			return untilNextHour ? `${amount} to ${nextHour}` : `${amount} past ${currentHour}`;
		}
		const spokenMinutes = minute < 10 ? `oh ${units[minute]}` : numberInWords(minute);
		return `${currentHour} ${spokenMinutes}`;
	}

	const colorProperties = ["--sky-upper", "--sky-middle", "--sky-horizon"];
	let timer;
	let picker;
	let cycle = null;
	let sunriseStart = null;
	const sunriseDuration = 12_500;
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

	function selectedTime(now) {
		return preview ?? [now.getHours(), now.getMinutes()];
	}

	function easeBetween(value, start, end) {
		const progress = Math.min(1, Math.max(0, (value - start) / (end - start)));
		return progress * progress * (3 - 2 * progress);
	}

	function daylightAt(hour) {
		// Approximate dawn and dusk from local clock time.
		const duskMidpoint = 17 + 50 / 60;
		return easeBetween(hour, 5.75, 7.25) * (1 - easeBetween(hour, duskMidpoint - 0.75, duskMidpoint + 0.75));
	}

	function overnightAt(hour) {
		// Ease into the dimmest text by midnight and lift it as the dawn sky brightens.
		return 1 - easeBetween(hour, 3.5, 5.5) + easeBetween(hour, 21.75, 24);
	}

	function paletteAt(hour) {
		const nextIndex = sky.findIndex(([stop]) => stop > hour);
		const from = sky[nextIndex - 1];
		const to = sky[nextIndex];
		const percent = 100 * (hour - from[0]) / (to[0] - from[0]);
		return from.slice(1).map((color, index) => `color-mix(in oklab, ${color}, ${to[index + 1]} ${percent}%)`);
	}

	function skyAt(hour, previewDawn = false) {
		const daylight = daylightAt(hour);
		return {
			colors: paletteAt(hour),
			daylight,
			// Preview the warmer horizon only during dawn, independently of shadow movement.
			glow: previewDawn && hour < 12 ? Math.min(1, daylight * 2, (1 - daylight) * 2.5) : 0,
			overnight: overnightAt(hour),
			// Side light peaks on the left at dawn and the right at dusk.
			lightX: Math.sin(2 * Math.PI * hour / 24),
		};
	}

	function sunriseAt(elapsed, current) {
		// Start with the blue lettering at 3:30. Give the last two hours through 7:30 more time.
		const hour = 3.5 + 2 * easeBetween(elapsed, 1500, 4500) + 2 * easeBetween(elapsed, 3500, 10_000);
		const dawn = skyAt(hour, true);
		if (reducedMotion.matches) dawn.lightX = current.lightX;

		// Blend the palettes at either end so a late-night replay doesn't race through the whole day.
		const amount = easeBetween(elapsed, 0, 1500) * (1 - easeBetween(elapsed, 10_000, sunriseDuration));
		if (amount === 1) return dawn;
		const mix = (from, to) => from + (to - from) * amount;
		const daylight = mix(current.daylight, dawn.daylight);
		return {
			colors: current.colors.map((color, i) => `color-mix(in oklab, ${color}, ${dawn.colors[i]} ${amount * 100}%)`),
			daylight,
			glow: mix(current.glow, dawn.glow),
			// Keep the pale blue ink off the bright sky on the way into night.
			overnight: mix(current.overnight, dawn.overnight) * (1 - easeBetween(daylight, 0, 0.4)),
			lightX: mix(current.lightX, dawn.lightX),
		};
	}

	function update() {
		clearTimeout(timer);
		const now = new Date();
		let [hour, minute] = selectedTime(now);
		let delay = preview ? null : minuteMs - now.getTime() % minuteMs;
		if (cycle) {
			const elapsed = performance.now() - cycle.startedAt;
			const minutes = (cycle.startMinute + Math.floor(elapsed / cycleStepMs)) % minutesPerDay;
			hour = Math.floor(minutes / 60);
			minute = minutes % 60;
			delay = Math.ceil(cycleStepMs - elapsed % cycleStepMs);
		}
		let frame = skyAt(hour + minute / 60, Boolean(preview || cycle));
		if (sunriseStart !== null) {
			const elapsed = performance.now() - sunriseStart;
			if (elapsed < sunriseDuration) {
				frame = sunriseAt(elapsed, frame);
				delay = cycleStepMs;
			} else {
				sunriseStart = null;
			}
		}
		const { colors, daylight, glow, overnight, lightX } = frame;

		root.toggleAttribute("data-miklic-sunrise", sunriseStart !== null);
		root.toggleAttribute("data-miklic-dawn", glow > 0);
		if (glow > 0) root.style.setProperty("--sky-dawn", `${glow * 100}%`);
		else root.style.removeProperty("--sky-dawn");
		root.dataset.miklicSky = daylight > 0.5 ? "day" : "night";
		root.toggleAttribute("data-miklic-sky-twilight", daylight >= 0.25 && daylight <= 0.8);
		root.style.setProperty("--sky-daylight", `${daylight * 100}%`);
		root.style.setProperty("--sky-overnight", `${overnight * 100}%`);
		root.style.setProperty("--sky-light-x", lightX.toFixed(4));
		colorProperties.forEach((property, index) => {
			root.style.setProperty(property, colors[index]);
		});

		const clockTime = formatTime(hour, minute);
		if (clockBlock && time.dateTime !== clockTime) {
			time.dateTime = clockTime;
			time.textContent = `It’s ${timeInWords(hour, minute)}`;
			time.setAttribute("aria-label", displayTime(hour, minute));
		}

		if (picker?.dialog.open) picker.showTime(hour, minute);
		if (delay !== null && !document.hidden) timer = setTimeout(update, delay);
	}

	update();
	requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("miklic-sky-ready")));
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) clearTimeout(timer);
		else update();
	});

	if (isFrontEnd) {
		const lightbox = document.querySelector(".wp-lightbox-overlay");
		if (lightbox) {
			enableLightboxGestures(lightbox);

			// Core supplies the image aspect ratio and thumbnail zoom coordinates.
			// Refit those dimensions inside the overlay's actual viewport and gutters.
			function fitLightboxImage() {
				if (!lightbox.hasAttribute("aria-modal")) {
					root.style.removeProperty("--miklic-lightbox-scroll");
					return;
				}
				root.style.setProperty("--miklic-lightbox-scroll", window.scrollY + "px");
				const style = getComputedStyle(lightbox);
				const width = parseFloat(style.getPropertyValue("--wp--lightbox-container-width"));
				const height = parseFloat(style.getPropertyValue("--wp--lightbox-container-height"));
				if (!(width > 0 && height > 0)) return;

				const availableWidth = lightbox.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
				const availableHeight = lightbox.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
				const original = document.querySelector(".wp-lightbox-container img.hide");
				// Respect small originals, including images already enlarged in the post.
				const sourceWidth = Math.max(Number(original?.dataset.miklicFullWidth || original?.getAttribute("width")) || original?.naturalWidth || width,
					original?.offsetWidth || 0, width);
				const fit = Math.min(availableWidth / width, availableHeight / height, sourceWidth / width);
				if (fit > 0) document.body.style.setProperty("--miklic-lightbox-fit", fit);
			}

			const caption = lightbox.querySelector(".wp-lightbox-caption-panel");
			if (caption) {
				// Core replaces the overlay's inline style when switching photos.
				new ResizeObserver(() => {
					// Refitting also changes the available caption width. Defer the write.
					requestAnimationFrame(() => {
						const height = `${caption.offsetHeight}px`;
						if (document.body.style.getPropertyValue("--miklic-caption-height") === height) return;
						document.body.style.setProperty("--miklic-caption-height", height);
						fitLightboxImage();
					});
				}).observe(caption);
			}
			new ResizeObserver(fitLightboxImage).observe(lightbox);
			const observer = new MutationObserver(fitLightboxImage);
			observer.observe(lightbox, { attributes: true, attributeFilter: ["style", "aria-modal"] });
			const image = lightbox.querySelector(".lightbox-image-container:not(.lightbox-thumbnail-container) img");
			if (image) observer.observe(image, { attributes: true, attributeFilter: ["src"] });
		}

		// Escape can close a pointer-opened lightbox without switching focus cues.
		document.addEventListener("pointerdown", () => {
			root.setAttribute("data-miklic-lightbox-pointer", "");
		}, { capture: true, passive: true });
		document.addEventListener("keydown", event => {
			if (event.key !== "Escape") root.removeAttribute("data-miklic-lightbox-pointer");
		}, { capture: true });

		function restorePreview() {
			sunriseStart = null;
			cycle = null;
			preview = readPreview();
			update();
		}

		window.addEventListener("popstate", restorePreview);
		window.addEventListener("pageshow", (event) => {
			if (event.persisted) restorePreview();
		});

		if (!document.body.classList.contains("miklic-no-sky")) {
			enableSunrise();
			if (CSS.supports("-webkit-touch-callout", "none") && matchMedia("(pointer: coarse)").matches) {
				// Include pages with a few pixels of overflow under Safari's toolbar.
				const fitSky = () => document.body.classList.toggle(
					"miklic-short-sky", root.scrollHeight < screen.height
				);
				new ResizeObserver(fitSky).observe(document.body);
				window.addEventListener("resize", fitSky);
				fitSky();
			}
		}
		if ("HTMLDialogElement" in window) {
			enableTimePicker();
		}
		// Dismiss through Core so it also restores focus and page scrolling.
		document.addEventListener("click", event => {
			const overlay = event.target.closest("header .wp-block-navigation__responsive-container.is-menu-open");
			if (!overlay || event.target.closest(".miklic-navigation-panel")) return;
			overlay.querySelector(".miklic-navigation-panel .wp-block-navigation-overlay-close")?.click();
		});
		enableHeaderSearch();
		enableResultsSelection();
		enableLinkContours();
		enableViewportTurn();
	}

	function enableLightboxGestures(lightbox) {
		const close = lightbox.querySelector(".wp-lightbox-close-button");
		if (!close) return;

		lightbox.addEventListener("click", event => {
			if (event.target.closest(".lightbox-image-container")) close.click();
		});

		// Core ignores clicks before the inline image finishes loading. Honor the
		// tap when it's ready, unless the reader has already moved on.
		function open(image) {
			if (image.complete) {
				image.click();
				return;
			}

			const pending = new AbortController();
			const { signal } = pending;
			const cancel = () => pending.abort();
			for (const type of ["pointerdown", "keydown", "scroll", "pagehide"]) {
				window.addEventListener(type, cancel, { signal });
			}
			image.addEventListener("error", cancel, { signal });
			image.addEventListener("load", () => {
				cancel();
				image.click();
			}, { signal });
		}

		let start;
		function begin(event) {
			const touch = event.touches[0];
			start = event.touches.length === 1 && !(window.visualViewport?.scale > 1)
				? { x: touch.clientX, y: touch.clientY, time: event.timeStamp, moved: false }
				: null;
		}

		function track(event) {
			if (!start) return;
			const touch = event.touches[0];
			if (event.touches.length !== 1 || window.visualViewport?.scale > 1) start = null;
			else if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10) start.moved = true;
		}

		function finish(event) {
			const origin = start;
			start = null;
			if (!origin || event.touches.length || event.defaultPrevented || window.visualViewport?.scale > 1) return;
			const touch = event.changedTouches[0];
			const dx = Math.abs(touch.clientX - origin.x);
			const dy = Math.abs(touch.clientY - origin.y);
			const tap = !origin.moved && Math.hypot(dx, dy) <= 10 && event.timeStamp - origin.time < 500;
			const enlarged = lightbox.contains(event.currentTarget);
			// Leave horizontal gallery drags to Core. A standalone photo can swipe away in either direction.
			const swipe = enlarged && Math.max(dx, dy) >= 50 &&
				(dy > dx || !lightbox.querySelector(".wp-lightbox-navigation-button:not([hidden])"));
			if (!tap && !swipe) return;

			// Skip Safari's synthesized hover/click and use Core's normal open and close actions once.
			if (event.cancelable) event.preventDefault();
			if (enlarged) close.click();
			else open(event.currentTarget);
		}

		for (const photo of document.querySelectorAll(".wp-lightbox-container > img, .wp-lightbox-overlay .lightbox-image-container")) {
			photo.addEventListener("touchstart", begin, { passive: true });
			photo.addEventListener("touchmove", track, { passive: true });
			photo.addEventListener("touchcancel", () => { start = null; });
			photo.addEventListener("touchend", finish);
		}
	}

	function enableViewportTurn() {
		const page = document.querySelector("body > .miklic-tiny-message ~ .wp-site-blocks");
		if (!page) return;

		const narrow = matchMedia("screen and (width < 220px)");
		const message = matchMedia("screen and (width <= 220px) and (height <= 220px)");
		const layoutAngle = () => message.matches ? null : narrow.matches ? -90 : 0;
		let angle = layoutAngle();
		let turn;

		function updateTurn() {
			const previous = angle;
			angle = layoutAngle();
			if (angle === previous) return;

			const remaining = parseFloat(getComputedStyle(page).rotate) || 0;
			turn?.cancel();
			if (angle === null || previous === null || reducedMotion.matches) return;

			// The theme has already turned the layout. Unwind from its last visible angle.
			const bounds = page.getBoundingClientRect();
			const center = narrow.matches ? innerWidth / 2 - bounds.left : innerHeight / 2 - bounds.top;
			const origin = `50% ${center}px`;
			turn = page.animate([
				{ rotate: `${previous - angle + remaining}deg`, transformOrigin: origin },
				{ rotate: "0deg", transformOrigin: origin },
			], { duration: 320, easing: "ease-in-out" });
		}

		narrow.addEventListener("change", updateTurn);
		message.addEventListener("change", updateTurn);
		reducedMotion.addEventListener("change", () => {
			if (reducedMotion.matches) turn?.cancel();
		});
	}

	function enableLinkContours() {
		if (!CSS.supports("clip-path", 'path("M 0 0 L 1 0 L 1 1 Z")')) return;

		const links = document.querySelectorAll(":is(.wp-block-site-title, .wp-block-post-title) a[href], .wp-block-navigation a.wp-block-navigation-item__content[href]:not(.miklic-navigation-panel *)");
		if (!links.length) return;

		const observer = new ResizeObserver(entries => {
			entries.forEach(({ target }) => updateLinkContour(target));
		});
		links.forEach(link => observer.observe(link));
		document.fonts.addEventListener("loadingdone", () => links.forEach(updateLinkContour));
	}

	function updateLinkContour(link) {
		const bounds = link.getBoundingClientRect();
		const style = getComputedStyle(link);
		const fontSize = parseFloat(style.fontSize);
		const radius = parseFloat(style.getPropertyValue("--miklic-link-radius")) || 4;
		const padding = fontSize * 0.12;
		const inlinePadding = padding + 2;
		const bleed = Math.max(padding * 2, inlinePadding);
		const range = document.createRange();
		range.selectNodeContents(link);
		const fragments = [...range.getClientRects()]
			.filter(rect => rect.width && rect.height)
			.sort((a, b) => a.top - b.top);
		if (!fragments.length) return;

		// Combine text fragments on the same line, including mixed inline formatting.
		const lines = [];
		for (const rect of fragments) {
			const line = lines.at(-1);
			if (line && rect.top - line.top < fontSize / 2) {
				line.left = Math.min(line.left, rect.left);
				line.right = Math.max(line.right, rect.right);
				line.bottom = Math.max(line.bottom, rect.bottom);
			} else {
				lines.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
			}
		}

		// Join the line bands at a shared edge so translucent fills never overlap.
		const seam = index => (lines[index].bottom + lines[index + 1].top) / 2;
		const startX = bounds.left - bleed;
		const startY = bounds.top - bleed;
		const bands = lines.map((line, index) => ({
			left: line.left - inlinePadding - startX,
			right: line.right + inlinePadding - startX,
			top: (index ? seam(index - 1) : line.top - padding) - startY,
			bottom: (index < lines.length - 1 ? seam(index) : line.bottom + padding) - startY,
		}));
		const corners = [
			...bands.flatMap(({ top, right, bottom }) => [[right, top], [right, bottom]]),
			...bands.reverse().flatMap(({ top, left, bottom }) => [[left, bottom], [left, top]]),
		].filter(([x, y], index, points) => index === 0 || x !== points[index - 1][0] || y !== points[index - 1][1]);

		const point = ([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`;
		const toward = ([x, y], [otherX, otherY]) => {
			const distance = Math.hypot(otherX - x, otherY - y);
			const fraction = Math.min(0.5, radius / distance);
			return [x + (otherX - x) * fraction, y + (otherY - y) * fraction];
		};
		const path = corners.map((corner, index) => {
			const previous = corners.at(index - 1);
			const next = corners[(index + 1) % corners.length];
			return `${index ? "L" : "M"} ${point(toward(corner, previous))} Q ${point(corner)} ${point(toward(corner, next))}`;
		}).join(" ");

		link.style.setProperty("--miklic-link-bleed", `${bleed}px`);
		link.style.setProperty("--miklic-link-clip", `path("${path} Z")`);
		link.dataset.miklicLinkContour = "";
	}

	function skyShortcutBlocked(target) {
		if (target.closest?.("input, textarea, select, [contenteditable], [role=slider], [role=textbox], audio, video")) return true;
		return [...document.querySelectorAll('dialog[open], [aria-modal="true"]')]
			.some((element) => element.getClientRects().length && getComputedStyle(element).visibility === "visible");
	}

	function enableSunrise() {
		function playSunrise() {
			sunriseStart = performance.now();
			update();
		}

		if (linkedSkyTime() === "sunrise") requestAnimationFrame(playSunrise);

		const konami = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
		let step = 0;
		let lastKey = 0;
		document.addEventListener("keydown", (event) => {
			if (event.defaultPrevented || event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey) {
				step = 0;
				return;
			}
			if (sunriseStart !== null) {
				if (event.key === "Escape" && !skyShortcutBlocked(event.target)) {
					sunriseStart = null;
					update();
				}
				return;
			}
			if (event.key === "Shift") return;
			if (event.timeStamp - lastKey > 2000) step = 0;
			const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
			if (!step && key !== konami[0]) return;
			if (skyShortcutBlocked(event.target)) {
				step = 0;
				return;
			}
			lastKey = event.timeStamp;
			if (key === konami[step]) step++;
			else step = key === konami[0] ? 1 : 0;
			// Keep the header in view when the code starts at the top of the page.
			if (step && window.scrollY <= 0 && (key === "ArrowUp" || key === "ArrowDown")) event.preventDefault();
			if (step !== konami.length) return;

			step = 0;
			playSunrise();
		});
	}

	function enableTimePicker() {
		function openPicker() {
			sunriseStart = null;
			picker ??= createTimePicker();
			picker.open();
		}

		document.querySelectorAll('a[href="#sky-time-dialog"]').forEach((link) => {
			link.setAttribute("aria-haspopup", "dialog");
			link.setAttribute("aria-controls", "sky-time-dialog");
			link.addEventListener("click", (event) => {
				if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

				event.preventDefault();
				link.focus({ preventScroll: true });
				openPicker();
			});
		});
		document.addEventListener("keydown", (event) => {
			const hasModifier = event.metaKey !== event.ctrlKey && event.shiftKey && !event.altKey;
			if (event.defaultPrevented || event.repeat || event.code !== "Period" || !hasModifier) return;

			if (picker?.dialog.open) {
				event.preventDefault();
				picker.dialog.close();
				return;
			}
			if (skyShortcutBlocked(event.target)) return;

			event.preventDefault();
			openPicker();
		});
	}

	function enableHeaderSearch() {
		const form = document.querySelector("form.header-search-form");
		const input = form?.querySelector('input[type="search"]');
		if (!input) return;

		const row = form.parentElement;
		const navigation = row.querySelector(":scope > nav");
		const search = document.createElement("div");
		search.className = "header-search";
		form.id ||= "header-search-form";
		form.inert = true;

		const trigger = document.createElement("button");
		trigger.type = "button";
		trigger.className = "header-search-trigger";
		trigger.setAttribute("aria-label", "Search");
		trigger.setAttribute("aria-controls", form.id);
		trigger.setAttribute("aria-expanded", "false");
		/*
		 * Lucide Search is derived from Feather. MIT License, Copyright (c) 2013-present Cole Bemis.
		 * Permission is hereby granted, free of charge, to any person obtaining a copy
		 * of this software and associated documentation files (the "Software"), to deal
		 * in the Software without restriction, including without limitation the rights
		 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
		 * copies of the Software, and to permit persons to whom the Software is
		 * furnished to do so, subject to the following conditions:
		 * The above copyright notice and this permission notice shall be included in all
		 * copies or substantial portions of the Software.
		 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
		 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
		 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
		 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
		 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
		 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
		 * SOFTWARE.
		 */
		trigger.innerHTML = `
			<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
				<path d="m21 21-4.34-4.34"/>
				<circle cx="11" cy="11" r="8"/>
			</svg>`;
		row.classList.add("miklic-header-search-row");
		form.before(search);
		search.append(trigger, form);

		function closeSearch(restoreFocus) {
			if (!search.hasAttribute("data-open")) return;
			search.removeAttribute("data-open");
			trigger.inert = false;
			trigger.setAttribute("aria-expanded", "false");
			if (navigation) navigation.inert = false;
			if (restoreFocus) trigger.focus({ preventScroll: true });
			form.inert = true;
		}

		trigger.addEventListener("click", () => {
			search.setAttribute("data-open", "");
			trigger.setAttribute("aria-expanded", "true");
			form.inert = false;
			if (navigation) navigation.inert = true;
			input.focus({ preventScroll: true });
			trigger.inert = true;
		});
		search.addEventListener("keydown", (event) => {
			if (event.key !== "Escape" || event.defaultPrevented) return;
			event.preventDefault();
			closeSearch(true);
		});
		search.addEventListener("focusout", (event) => {
			if (event.relatedTarget && !search.contains(event.relatedTarget)) closeSearch(false);
		});
		document.addEventListener("pointerdown", (event) => {
			if (!search.contains(event.target)) closeSearch(false);
		});
	}

	function enableResultsSelection() {
		const input = document.querySelector(".miklic-results-search input[type='search']");
		if (!input) return;

		let enteringWithPointer = false;
		input.addEventListener("focus", () => input.select());
		input.addEventListener("pointerdown", event => {
			enteringWithPointer = event.button === 0 && document.activeElement !== input;
		});
		input.addEventListener("click", () => {
			// Let the browser finish placing the caret before selecting the query.
			if (enteringWithPointer) requestAnimationFrame(() => {
				if (document.activeElement === input) input.select();
			});
			enteringWithPointer = false;
		});
	}

	function enablePanelDismiss(dialog) {
		function isOutsideDialog(event) {
			if (event.target !== dialog) return false;
			const { left, right, top, bottom } = dialog.getBoundingClientRect();
			return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
		}

		let pressedBackdrop = false;
		dialog.addEventListener("pointerdown", event => { pressedBackdrop = isOutsideDialog(event); });
		dialog.addEventListener("click", event => {
			if (pressedBackdrop && isOutsideDialog(event)) dialog.close();
			pressedBackdrop = false;
		});
	}

	function updatePreviewUrl(value) {
		const url = new URL(window.location.href);
		if (url.searchParams.get("sky-time") === value) return;
		if (value) {
			url.searchParams.set("sky-time", value);
		} else {
			url.searchParams.delete("sky-time");
		}
		window.history.replaceState(window.history.state, "", url);
	}

	function createTimePicker() {
		const dialog = document.createElement("dialog");
		dialog.id = "sky-time-dialog";
		dialog.className = "sky-time-dialog";
		dialog.setAttribute("aria-label", "Sky time");
		dialog.innerHTML = `
			<div class="sky-time-controls">
				<div class="sky-time-track">
					<input id="sky-time-slider" type="range" min="0" max="1439" step="1" aria-label="Sky time" autofocus>
				</div>
				<div class="sky-time-ticks" aria-hidden="true">
					<span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>11:59 PM</span>
				</div>
			</div>
		`;
		const slider = dialog.querySelector("#sky-time-slider");
		let pendingUrlTime = null;

		function selectSliderTime() {
			cycle = null;
			const minutes = slider.valueAsNumber;
			preview = [Math.floor(minutes / 60), minutes % 60];
			const value = formatTime(...preview);
			pendingUrlTime = storeTime(value) ? null : value;
			if (pendingUrlTime === null) updatePreviewUrl(null);
			update();
		}
		slider.addEventListener("input", selectSliderTime);
		dialog.addEventListener("keydown", (event) => {
			if (!["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(event.key)) return;
			// The slider already has focus. Let the first Tab reveal it in place.
			if (event.key === "Tab" && event.target === slider && !slider.hasAttribute("data-keyboard-focus")) event.preventDefault();
			slider.setAttribute("data-keyboard-focus", "");
		});
		dialog.addEventListener("pointerdown", () => slider.removeAttribute("data-keyboard-focus"));
		slider.addEventListener("pointerdown", (event) => {
			if (cycle && event.button === 0) selectSliderTime();
		});
		reducedMotion.addEventListener("change", () => {
			if (reducedMotion.matches && cycle) {
				cycle = null;
				update();
			}
		});
		enablePanelDismiss(dialog);
		dialog.addEventListener("close", () => {
			if (dialog.open) return;
			cycle = null;
			if (pendingUrlTime !== null) {
				updatePreviewUrl(pendingUrlTime);
				pendingUrlTime = null;
			}
			update();
		});
		const spectrum = Array.from({ length: 97 }, (_, index) => {
			const minute = Math.min(index * 15, 1439);
			return `${paletteAt(minute / 60)[1]} ${minute / 1439 * 100}%`;
		}).join(", ");
		dialog.style.setProperty("--sky-time-spectrum", `linear-gradient(90deg in oklab, ${spectrum})`);
		document.body.append(dialog);
		return {
			dialog,
			open() {
				if (dialog.open) return;
				slider.removeAttribute("data-keyboard-focus");
				dialog.showModal();
				if (!reducedMotion.matches) {
					const [hour, minute] = selectedTime(new Date());
					cycle = { startMinute: hour * 60 + minute, startedAt: performance.now() };
				}
				update();
			},
			showTime(hour, minute) {
				slider.valueAsNumber = hour * 60 + minute;
				slider.setAttribute("aria-valuetext", displayTime(hour, minute));
			},
		};
	}
})();
