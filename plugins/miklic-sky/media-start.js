(() => {
	const prototypes = document.querySelectorAll("iframe[data-miklic-start-in-view]");
	if (!prototypes.length) return;

	const threshold = 0.55;
	const observer = new IntersectionObserver(entries => {
		for (const { target, intersectionRatio } of entries) {
			if (intersectionRatio >= threshold) {
				observer.unobserve(target);
				target.src = target.dataset.src;
			}
		}
	}, { threshold });

	for (const prototype of prototypes) observer.observe(prototype);
})();
