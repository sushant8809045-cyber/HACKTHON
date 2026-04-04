/**
 * landing.js
 * Landing Page Animations (GSAP used only for hero entrance + simulation)
 * All below-fold content is ALWAYS VISIBLE via CSS — no scroll-reveal hiding.
 */

document.addEventListener("DOMContentLoaded", () => {
    const landingView = document.getElementById("landingView");
    if (!landingView) return;

    const hasGSAP = typeof gsap !== 'undefined';

    if (hasGSAP) {
        // --- Hero Entrance Animation (above-the-fold only) ---
        const heroTl = gsap.timeline({ defaults: { ease: "power3.out" } });
        heroTl.from(".l-navbar", { y: -40, opacity: 0, duration: 0.7 })
              .from(".l-hero-title", { y: 25, opacity: 0, duration: 0.7 }, "-=0.3")
              .from(".l-hero-subtitle", { y: 20, opacity: 0, duration: 0.7 }, "-=0.5")
              .from(".l-hero-actions", { y: 15, opacity: 0, duration: 0.7 }, "-=0.5")
              .from(".l-hero-stats .l-stat", { y: 15, opacity: 0, duration: 0.5, stagger: 0.1 }, "-=0.4")
              .from(".l-hero-visual", { x: 40, opacity: 0, duration: 0.8 }, "-=0.8");

        // --- Counter Animations ---
        gsap.to(".counter-users", {
            innerHTML: 80,
            duration: 2.5,
            snap: { innerHTML: 1 },
            ease: "power2.out"
        });

        gsap.to({ val: 0 }, {
            val: 5.4,
            duration: 2.5,
            ease: "power2.out",
            onUpdate: function() {
                const el = document.querySelector(".counter-shops");
                if (el) el.innerHTML = this.targets()[0].val.toFixed(1);
            }
        });

        // --- Live System Simulation ---
        (function runSimulation() {
            const simTl = gsap.timeline({ repeat: -1, repeatDelay: 1.5 });
            simTl.set(".sim-line-active", { width: "0%" });

            simTl.to(".sim-user", { className: "sim-node sim-user node-active", duration: 0.3 })
                 .to(".sim-line-1 .sim-line-active", { width: "100%", duration: 0.5 })
                 .to(".sim-user", { className: "sim-node sim-user", duration: 0.2 }, "-=0.2");

            simTl.to(".sim-slot", { className: "sim-node sim-slot node-active", duration: 0.3 })
                 .to(".sim-line-2 .sim-line-active", { width: "100%", duration: 0.5 })
                 .to(".sim-slot", { className: "sim-node sim-slot", duration: 0.2 }, "-=0.2");

            simTl.to(".sim-token", { className: "sim-node sim-token node-active", duration: 0.3 })
                 .to(".sim-line-3 .sim-line-active", { width: "100%", duration: 0.5 })
                 .to(".sim-token", { className: "sim-node sim-token", duration: 0.2 }, "-=0.2");

            simTl.to(".sim-vendor", { className: "sim-node sim-vendor node-active", duration: 0.3 })
                 .to("#queueCount", { 
                     innerHTML: "11", 
                     duration: 0.3,
                     onStart: () => {
                         gsap.fromTo("#queueCount", 
                             { scale: 1.3, color: "#059669" }, 
                             { scale: 1, color: "#dc2626", duration: 0.5 }
                         );
                     }
                 })
                 .to(".sim-vendor", { className: "sim-node sim-vendor", duration: 0.3, delay: 0.5 });
        })();
    } else {
        // Static fallback if GSAP fails to load
        const usersEl = document.querySelector(".counter-users");
        const shopsEl = document.querySelector(".counter-shops");
        if (usersEl) usersEl.textContent = "80";
        if (shopsEl) shopsEl.textContent = "5.4";
    }
});

// --- Navigation Helpers ---
window.scrollToRoles = function() {
    const el = document.getElementById("entry-roles");
    if (el) el.scrollIntoView({ behavior: 'smooth' });
};

window.scrollToSystem = function() {
    const el = document.getElementById("features");
    if (el) el.scrollIntoView({ behavior: 'smooth' });
};

// Intercept selectRole to animate out landing view
const originalSelectRole = window.selectRole;
window.selectRole = function(role) {
    if (typeof originalSelectRole === 'function') {
        const landingView = document.getElementById("landingView");
        if (landingView && landingView.classList.contains('active')) {
            if (typeof gsap !== 'undefined') {
                gsap.to(landingView, { opacity: 0, duration: 0.3, onComplete: () => {
                    landingView.classList.remove('active');
                    landingView.style.opacity = '';
                    originalSelectRole(role);
                    const loginView = document.getElementById('loginView');
                    if (loginView) gsap.from(loginView, { opacity: 0, y: 15, duration: 0.3 });
                }});
            } else {
                landingView.classList.remove('active');
                originalSelectRole(role);
            }
        } else {
            originalSelectRole(role);
        }
    }
};
