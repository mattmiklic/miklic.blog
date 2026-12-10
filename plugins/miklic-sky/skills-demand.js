(() => {
	function element(tag, className, text) {
		const node = document.createElement(tag);
		if (className) node.className = "skills-demand-" + className;
		if (text) node.textContent = text;
		return node;
	}

	function svg(tag, attributes) {
		const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
		for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
		return node;
	}

	// Each curve passes through the midpoint between consecutive quarters.
	function linePath(ranks, quarterX, rankY) {
		return ranks.map((rank, index) => {
			const x = quarterX(index);
			const y = rankY(rank);
			if (index === 0) return `M ${x} ${y}`;
			const middle = (quarterX(index - 1) + x) / 2;
			return `C ${middle} ${rankY(ranks[index - 1])}, ${middle} ${y}, ${x} ${y}`;
		}).join(" ");
	}

	function mount(figure) {
		const { periods, skills } = JSON.parse(figure.dataset.miklicChart);
		if (!Array.isArray(periods) || periods.length < 2 || !Array.isArray(skills) || !skills.length) return;
		const rowHeight = 50;
		const chartHeight = skills.length * rowHeight;
		const rankY = rank => (rank - 0.5) * rowHeight;
		const growth = skill => skill.counts.at(-1) - skill.counts[0];
		const fastestGrowth = Math.max(...skills.map(growth));
		const section = document.createElement("section");
		section.className = "skills-demand";
		section.setAttribute("aria-label", "Skills in demand, interactive chart");
		const header = element("header", "header");
		header.append(element("h2", "heading", "Skills in demand"), element("p", "note", "Mock quarterly data"));

		const scroll = element("div", "scroll");
		scroll.tabIndex = 0;
		scroll.setAttribute("role", "region");
		scroll.setAttribute("aria-label", "Quarterly skill demand chart");
		const chart = element("div", "chart");
		const timeline = element("div", "timeline");
		timeline.setAttribute("aria-hidden", "true");
		const plot = element("div", "plot");
		const drawing = svg("svg", { width: "100%", height: chartHeight, "aria-hidden": "true" });
		plot.append(drawing);
		const labels = element("ol", "labels");
		labels.setAttribute("aria-label", "Featured skills in current demand order");
		labels.style.setProperty("--skills-demand-row", rowHeight + "px");
		chart.append(timeline, plot, labels);
		scroll.append(chart);
		section.append(header, scroll);

		const axis = periods.map(period => {
			const [quarter, year] = period.split(" ");
			const label = element("span", "period", quarter);
			label.append(element("span", "year", year));
			timeline.append(label);
			const guide = svg("line", { y1: 7, y2: chartHeight - 7, class: "skills-demand-guide" });
			drawing.append(guide);
			return { label, guide };
		});

		const series = skills.map(skill => {
			const change = growth(skill);
			const color = change === fastestGrowth ? "primary" : "neutral";
			const track = svg("g", { class: "skills-demand-series", "data-color": color, "data-skill": skill.name });
			const line = svg("path", { class: "skills-demand-line" });
			const hitArea = svg("path", { class: "skills-demand-hit-area" });
			track.append(line, hitArea);
			const points = skill.ranks.map((rank, index) => {
				const point = svg("g", { class: "skills-demand-point" });
				const title = svg("title", {});
				title.textContent = `${skill.name} · ${periods[index]}: ${skill.counts[index]} teams, rank ${rank}`;
				const circle = svg("circle", { cy: rankY(rank), r: 10 });
				const numeral = svg("text", { y: rankY(rank), dy: "0.35em", "text-anchor": "middle" });
				numeral.textContent = rank;
				point.append(title, circle, numeral);
				track.append(point);
				return { circle, numeral };
			});
			drawing.append(track);

			const row = element("li", "label");
			row.dataset.skill = skill.name;
			const button = element("button", "skill");
			button.type = "button";
			button.setAttribute("aria-pressed", "false");
			const history = skill.ranks.map((rank, index) => `${periods[index]}: rank ${rank}, ${skill.counts[index]} teams`);
			button.setAttribute("aria-label", `${skill.name}. ${history.join(". ")}.`);
			const detail = element("span", "detail", `${skill.counts.at(-1)} teams`);
			detail.append(element("span", "change", `+${change}`));
			button.append(element("span", "name", skill.name), detail);
			row.append(button);
			labels.append(row);
			return { skill, track, line, hitArea, points, row, button };
		});

		const legend = element("p", "legend", "Fastest-growing skill");
		const swatch = element("span", "swatch");
		swatch.setAttribute("aria-hidden", "true");
		legend.prepend(swatch);
		section.append(legend);

		let hovered = null;
		let focused = null;
		let selected = null;
		const skillAt = event => event.target.closest?.("[data-skill]")?.dataset.skill ?? null;
		function highlight() {
			const active = hovered ?? focused ?? selected;
			chart.dataset.exploring = String(active !== null);
			for (const { skill, track, row, button } of series) {
				track.dataset.active = row.dataset.active = String(skill.name === active);
				button.setAttribute("aria-pressed", String(skill.name === selected));
			}
		}
		chart.addEventListener("pointerover", event => {
			hovered = skillAt(event);
			highlight();
		});
		chart.addEventListener("pointerleave", () => {
			hovered = null;
			highlight();
		});
		chart.addEventListener("focusin", event => {
			focused = skillAt(event);
			highlight();
		});
		chart.addEventListener("focusout", () => {
			focused = null;
			highlight();
		});
		labels.addEventListener("click", event => {
			const name = skillAt(event);
			if (!name) return;
			selected = selected === name ? null : name;
			highlight();
		});
		highlight();

		function resize() {
			const width = plot.clientWidth;
			if (!width) return;
			const quarterX = index => 14 + index * (width - 28) / (periods.length - 1);
			drawing.setAttribute("viewBox", `0 0 ${width} ${chartHeight}`);
			axis.forEach(({ label, guide }, index) => {
				const x = quarterX(index);
				label.style.left = x / width * 100 + "%";
				guide.setAttribute("x1", x);
				guide.setAttribute("x2", x);
			});
			for (const { skill, line, hitArea, points } of series) {
				const path = linePath(skill.ranks, quarterX, rankY);
				line.setAttribute("d", path);
				hitArea.setAttribute("d", path);
				points.forEach(({ circle, numeral }, index) => {
					circle.setAttribute("cx", quarterX(index));
					numeral.setAttribute("x", quarterX(index));
				});
			}
		}

		const image = figure.querySelector("img");
		const slot = element("div", "slot");
		slot.append(section);
		figure.insertBefore(slot, image);
		if (typeof HTMLDialogElement !== "undefined") {
			const expand = element("button", "expand");
			expand.type = "button";
			expand.setAttribute("aria-label", "Enlarge skills chart");
			expand.innerHTML = window.miklicLightbox.expandIcon;
			header.append(expand);
			const lightbox = window.miklicLightbox.mountImage({
				stage: section, slot, trigger: expand, name: "Skills in demand", className: "miklic-skills-dialog",
				preserveAspectRatio: true, fitToViewport: true,
			});
			section.addEventListener("click", event => {
				if (event.detail > 0 && !expand.contains(event.target)) lightbox.open();
			});
		}
		resize();
		new ResizeObserver(resize).observe(plot);
		image.hidden = true;

		const pair = figure.closest(".matticspace-skills-pair");
		const assessment = pair?.querySelector(".wp-block-image:not(.is-style-skills-demand-demo) img");
		if (assessment) {
			const fitPreview = new ResizeObserver(() => {
				if (section.parentElement !== slot) return;
				const zoom = Number(getComputedStyle(section).zoom) || 1;
				const chartHeight = section.getBoundingClientRect().height / zoom;
				const imageHeight = assessment.getBoundingClientRect().height;
				if (chartHeight && imageHeight) {
					const scale = Math.min(1, imageHeight / chartHeight).toFixed(4);
					if (slot.style.getPropertyValue("--skills-preview-scale") !== scale) {
						slot.style.setProperty("--skills-preview-scale", scale);
					}
				}
			});
			fitPreview.observe(assessment);
			fitPreview.observe(section);
		}
	}

	for (const figure of document.querySelectorAll("figure.is-style-skills-demand-demo[data-miklic-chart]:has(> img)")) mount(figure);
})();
