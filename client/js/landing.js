/**
 * landing.js
 * GSAP Animations and Landing Page logic.
 */

document.addEventListener("DOMContentLoaded", () => {
    // Only run if landing page is active
    const landingView = document.getElementById("landingView");
    if (!landingView) return;

    // Register ScrollTrigger
    gsap.registerPlugin(ScrollTrigger);

    // --- 1. Hero Animations ---
    const heroTl = gsap.timeline();
    
    heroTl.from(".l-navbar", { y: -50, opacity: 0, duration: 0.8, ease: "power3.out" })
          .from(".l-hero-title", { y: 30, opacity: 0, duration: 0.8, ease: "power3.out" }, "-=0.4")
          .from(".l-hero-subtitle", { y: 20, opacity: 0, duration: 0.8, ease: "power3.out" }, "-=0.6")
          .from(".l-hero-actions", { y: 20, opacity: 0, duration: 0.8, ease: "power3.out" }, "-=0.6")
          .from(".l-hero-stats", { y: 20, opacity: 0, duration: 0.8, ease: "power3.out" }, "-=0.6")
          .from(".l-hero-visual", { x: 50, opacity: 0, duration: 1, ease: "power3.out" }, "-=1");

    // --- 2. Counter Animations ---
    // User Stat Counter (80 Cr)
    gsap.to(".counter-users", {
        innerHTML: 80,
        duration: 2.5,
        snap: { innerHTML: 1 },
        ease: "power2.out"
    });

    // Shops Counter (5.4L -> we'll animate 5.4 visually by animating 54 and dividing by 10)
    gsap.to({ val: 0 }, {
        val: 5.4,
        duration: 2.5,
        ease: "power2.out",
        onUpdate: function() {
            document.querySelector(".counter-shops").innerHTML = this.targets()[0].val.toFixed(1);
        }
    });

    // --- 3. Live System Simulation Loop (Hero Right Side) ---
    function runSimulation() {
        const simTl = gsap.timeline({ repeat: -1, repeatDelay: 1 });
        
        // Reset states
        simTl.set(".sim-node", { className: "sim-node" })
             .set(".sim-line-active", { width: "0%" });

        // Step 1: User
        simTl.to(".sim-user", { className: "sim-node sim-user node-active", duration: 0.3 })
             .to(".sim-line-1 .sim-line-active", { width: "100%", duration: 0.6 })
             .to(".sim-user", { className: "sim-node sim-user", duration: 0.3 }, "-=0.3");

        // Step 2: Book Slot
        simTl.to(".sim-slot", { className: "sim-node sim-slot node-active", duration: 0.3 })
             .to(".sim-line-2 .sim-line-active", { width: "100%", duration: 0.6 })
             .to(".sim-slot", { className: "sim-node sim-slot", duration: 0.3 }, "-=0.3");

        // Step 3: Token
        simTl.to(".sim-token", { className: "sim-node sim-token node-active", duration: 0.3 })
             .to(".sim-line-3 .sim-line-active", { width: "100%", duration: 0.6 })
             .to(".sim-token", { className: "sim-node sim-token", duration: 0.3 }, "-=0.3");

        // Step 4: Vendor & Queue Reduction
        simTl.to(".sim-vendor", { className: "sim-node sim-vendor node-active", duration: 0.3 })
             .to("#queueCount", { 
                 innerHTML: "11", 
                 duration: 0.3, 
                 onStart: () => {
                     gsap.fromTo("#queueCount", { scale: 1.5, color: "#00cec9" }, { scale: 1, color: "#fab1a0", duration: 0.5 });
                 }
             })
             .to(".sim-vendor", { className: "sim-node sim-vendor", duration: 0.3, delay: 0.5 });
    }
    
    runSimulation();

    // --- 4. Background Orbs Parallax/Floating ---
    gsap.to(".bg-orb-purple", {
        y: 100, x: 50,
        duration: 10,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut"
    });
    gsap.to(".bg-orb-teal", {
        y: -100, x: -50,
        duration: 12,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut"
    });

    // --- 5. Scroll Animations for Sections ---
    
    // Features Stagger
    gsap.from(".l-feature-card", {
        scrollTrigger: {
            trigger: ".l-features",
            start: "top 80%"
        },
        y: 50,
        opacity: 0,
        duration: 0.8,
        stagger: 0.2,
        ease: "power3.out"
    });

    // Problem vs Solution slide in
    gsap.from(".l-problem", {
        scrollTrigger: {
            trigger: ".l-split",
            start: "top 80%"
        },
        x: -50,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out"
    });
    gsap.from(".l-solution", {
        scrollTrigger: {
            trigger: ".l-split",
            start: "top 80%"
        },
        x: 50,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out"
    });

    // How It Works Steps
    gsap.from(".l-step", {
        scrollTrigger: {
            trigger: ".l-steps",
            start: "top 80%"
        },
        y: 30,
        opacity: 0,
        duration: 0.6,
        stagger: 0.2,
        ease: "back.out(1.5)"
    });

    // Roles Stagger
    gsap.from(".l-role-card", {
        scrollTrigger: {
            trigger: ".l-roles",
            start: "top 85%"
        },
        scale: 0.9,
        opacity: 0,
        duration: 0.6,
        stagger: 0.2,
        ease: "back.out(1.2)"
    });

});

// --- Navigation Helpers ---
window.scrollToRoles = function() {
    document.getElementById("entry-roles").scrollIntoView({ behavior: 'smooth' });
}

window.scrollToSystem = function() {
    document.getElementById("features").scrollIntoView({ behavior: 'smooth' });
}

// Intercept existing selectRole from app.js to hide landingView
const originalSelectRole = window.selectRole;
window.selectRole = function(role) {
    if (typeof originalSelectRole === 'function') {
        const landingView = document.getElementById("landingView");
        if(landingView) {
            // Animate out GSAP then switch
            gsap.to(landingView, { opacity: 0, duration: 0.4, onComplete: () => {
                landingView.classList.remove('active');
                originalSelectRole(role);
                const roleContent = document.getElementById(role === 'citizen' ? 'loginView' : (role === 'vendor' ? 'loginView' : 'loginView')); 
                // Note: The original login flow decides icon and text.
                if(roleContent) gsap.from(roleContent, { opacity: 0, y: 20, duration: 0.4 });
            }});
        } else {
            originalSelectRole(role);
        }
    }
}
