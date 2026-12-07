/* Horizontal product rails on the homepage */
(function () {
  'use strict';

  function initShowcases() {
    document.querySelectorAll('.showcase').forEach(function (showcase) {
      var track = showcase.querySelector('.showcase__track');
      var next = showcase.querySelector('.showcase__next');
      var prev = showcase.querySelector('.showcase__prev');

      if (!track) return;

      track.querySelectorAll(':scope > .card').forEach(function (card) {
        card.hidden = false;
        card.removeAttribute('hidden');
      });

      function updateArrows() {
        var hasOverflow = track.scrollWidth > track.clientWidth + 4;

        [next, prev].forEach(function (button) {
          if (button) button.disabled = !hasOverflow;
        });
      }

      function scrollTrack(direction) {
        var distance = Math.max(track.clientWidth * 0.8, 220);

        track.scrollBy({
          left: direction * distance,
          behavior: 'smooth'
        });
      }

      if (next) {
        next.addEventListener('click', function () {
          scrollTrack(1);
        });
      }

      if (prev) {
        prev.addEventListener('click', function () {
          scrollTrack(-1);
        });
      }

      track.addEventListener('scroll', updateArrows, { passive: true });

      window.addEventListener('resize', updateArrows);

      if (window.MutationObserver) {
        var observer = new MutationObserver(function () {
          window.requestAnimationFrame(updateArrows);
        });

        observer.observe(track, { childList: true });
      }

      window.requestAnimationFrame(updateArrows);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initShowcases);
  } else {
    initShowcases();
  }
})();