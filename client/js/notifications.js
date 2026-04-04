/* ================================================================
   ANNADARPAN — NOTIFICATION SYSTEM
   Role-specific notifications for Citizen, Vendor, and Government
   ================================================================ */

/* ========== NOTIFICATION DATA STORE ========== */
const notifStore = {
    citizen: [],
    vendor: [],
    govt: []
};

/* ========== TOGGLE PANEL ========== */
function toggleNotifPanel(role) {
    const panel = document.getElementById(`${role}NotifPanel`);
    if (!panel) return;

    // Close all other panels first
    ['citizen', 'vendor', 'govt'].forEach(r => {
        if (r !== role) {
            const otherPanel = document.getElementById(`${r}NotifPanel`);
            if (otherPanel) otherPanel.classList.remove('notif-panel-open');
        }
    });

    panel.classList.toggle('notif-panel-open');

    // Mark all as read when opening
    if (panel.classList.contains('notif-panel-open')) {
        notifStore[role].forEach(n => n.read = true);
        updateNotifBadge(role);
    }
}

// Close panel when clicking outside
document.addEventListener('click', (e) => {
    ['citizen', 'vendor', 'govt'].forEach(role => {
        const wrapper = document.getElementById(`${role}NotifWrapper`);
        if (wrapper && !wrapper.contains(e.target)) {
            const panel = document.getElementById(`${role}NotifPanel`);
            if (panel) panel.classList.remove('notif-panel-open');
        }
    });
});

/* ========== ADD NOTIFICATION ========== */
function addNotification(role, { icon, title, message, type = 'info', timestamp = null }) {
    const notif = {
        id: 'notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        icon,
        title,
        message,
        type, // 'info', 'success', 'warning', 'danger'
        timestamp: timestamp || new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        read: false,
        createdAt: Date.now()
    };

    notifStore[role].unshift(notif);

    // Keep max 25 notifications
    if (notifStore[role].length > 25) {
        notifStore[role] = notifStore[role].slice(0, 25);
    }

    updateNotifBadge(role);
    renderNotifList(role);
    playNotifSound(role);
    showNotifToast(role, notif);

    return notif;
}

/* ========== UPDATE BADGE ========== */
function updateNotifBadge(role) {
    const badge = document.getElementById(`${role}NotifBadge`);
    if (!badge) return;
    const unread = notifStore[role].filter(n => !n.read).length;
    badge.textContent = unread;
    badge.style.display = unread > 0 ? 'flex' : 'none';

    // Add bounce animation on new notification
    if (unread > 0) {
        const bell = badge.parentElement;
        bell.classList.add('notif-bell-ring');
        setTimeout(() => bell.classList.remove('notif-bell-ring'), 800);
    }
}

/* ========== RENDER NOTIFICATION LIST ========== */
function renderNotifList(role) {
    const list = document.getElementById(`${role}NotifList`);
    if (!list) return;

    if (notifStore[role].length === 0) {
        list.innerHTML = '<div class="notif-empty"><div class="notif-empty-icon">🔕</div>No notifications yet</div>';
        return;
    }

    list.innerHTML = notifStore[role].map(n => `
        <div class="notif-item notif-type-${n.type} ${n.read ? '' : 'notif-unread'}" data-id="${n.id}">
            <div class="notif-item-icon">${n.icon}</div>
            <div class="notif-item-content">
                <div class="notif-item-title">${n.title}</div>
                <div class="notif-item-msg">${n.message}</div>
                <div class="notif-item-time">${n.timestamp}</div>
            </div>
            <div class="notif-item-dot ${n.read ? '' : 'notif-dot-active'}"></div>
        </div>
    `).join('');
}

/* ========== CLEAR NOTIFICATIONS ========== */
function clearNotifications(role) {
    notifStore[role] = [];
    updateNotifBadge(role);
    renderNotifList(role);
}

/* ========== NOTIFICATION SOUND ========== */
function playNotifSound(role) {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';

        if (role === 'citizen') {
            osc.frequency.setValueAtTime(660, ctx.currentTime);
            osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
        } else if (role === 'vendor') {
            osc.frequency.setValueAtTime(523, ctx.currentTime);
            osc.frequency.setValueAtTime(698, ctx.currentTime + 0.1);
        } else {
            osc.frequency.setValueAtTime(440, ctx.currentTime);
            osc.frequency.setValueAtTime(587, ctx.currentTime + 0.12);
        }

        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.35);
    } catch (e) { /* silent */ }
}

/* ========== FLOATING TOAST FOR NEW NOTIFICATIONS ========== */
function showNotifToast(role, notif) {
    let container = document.getElementById('notifToastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'notifToastContainer';
        container.className = 'notif-toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `notif-toast notif-toast-${notif.type}`;
    toast.innerHTML = `
        <span class="notif-toast-icon">${notif.icon}</span>
        <div class="notif-toast-body">
            <div class="notif-toast-title">${notif.title}</div>
            <div class="notif-toast-msg">${notif.message}</div>
        </div>
    `;
    container.appendChild(toast);

    // Auto remove after 5 seconds
    setTimeout(() => {
        toast.classList.add('notif-toast-exit');
        setTimeout(() => toast.remove(), 500);
    }, 5000);
}


/* ================================================================
   CITIZEN NOTIFICATIONS — Auto-generated on events
   - Token time slot alerts
   - Stock updates
   - Vendor delay/distribution alerts
   ================================================================ */

function initCitizenNotifications() {
    // Welcome notification
    addNotification('citizen', {
        icon: '👋',
        title: 'Welcome back!',
        message: 'Your ration card is verified. Check nearby vendor slots.',
        type: 'success'
    });

    // Token slot reminder
    setTimeout(() => {
        addNotification('citizen', {
            icon: '🗓️',
            title: 'Slot Reminder',
            message: 'Your booked slot is approaching. Prepare your QR token for collection.',
            type: 'info'
        });
    }, 12000);

    // Stock update
    setTimeout(() => {
        addNotification('citizen', {
            icon: '📦',
            title: 'Stock Update — Sharma FPS',
            message: 'Fresh rice (120 kg) and wheat (80 kg) stock available at Sharma Fair Price Shop.',
            type: 'success'
        });
    }, 20000);

    // Delay alert from vendor
    setTimeout(() => {
        addNotification('citizen', {
            icon: '⚠️',
            title: 'Vendor Delay Alert',
            message: 'Gupta Ration Depot has reported a 30-minute delay due to technical issues. Your slot has been adjusted.',
            type: 'warning'
        });
    }, 35000);

    // AI recommendation
    setTimeout(() => {
        addNotification('citizen', {
            icon: '🧠',
            title: 'Smart Recommendation',
            message: 'Low crowd detected at Patel PDS Outlet (3.8 km). Best time: 2:00 - 3:30 PM today.',
            type: 'info'
        });
    }, 50000);

    // Distribution complete alert
    setTimeout(() => {
        addNotification('citizen', {
            icon: '✅',
            title: 'Distribution Complete',
            message: 'Your ration for this month has been successfully distributed. Rate your experience!',
            type: 'success'
        });
    }, 65000);

    // Stock running low warning
    setTimeout(() => {
        addNotification('citizen', {
            icon: '🚨',
            title: 'Low Stock Warning',
            message: 'Sugar stock running low at Reddy Distribution Centre. Only 8 kg remaining. Book soon!',
            type: 'danger'
        });
    }, 80000);
}


/* ================================================================
   VENDOR NOTIFICATIONS — Auto-generated on events
   - New token generated by citizen
   - Government sent more stock
   - User delay / reschedule slot
   ================================================================ */

function initVendorNotifications() {
    // Welcome
    addNotification('vendor', {
        icon: '🏪',
        title: 'Shop Online',
        message: 'Your shop is now live. Token queue and stock management active.',
        type: 'success'
    });

    // New token generated
    setTimeout(() => {
        addNotification('vendor', {
            icon: '🎫',
            title: 'New Token Generated',
            message: 'Rajesh Kumar (TKN-0107) booked slot 10:00 - 11:30 AM for 3 family members.',
            type: 'info'
        });
    }, 10000);

    // Government stock supply
    setTimeout(() => {
        addNotification('vendor', {
            icon: '🚛',
            title: 'Government Stock Dispatch',
            message: 'New stock dispatched: Rice 200 kg, Wheat 150 kg, Sugar 50 kg. Expected arrival: Tomorrow 8 AM.',
            type: 'success'
        });
    }, 22000);

    // User reschedule
    setTimeout(() => {
        addNotification('vendor', {
            icon: '🔄',
            title: 'Slot Rescheduled',
            message: 'Priya Singh (TKN-0103) rescheduled from 12:00 PM to 2:00 PM slot.',
            type: 'warning'
        });
    }, 32000);

    // Another new token
    setTimeout(() => {
        addNotification('vendor', {
            icon: '🎫',
            title: 'New Token Generated',
            message: 'Anita Reddy (TKN-0108) booked slot 4:00 - 5:30 PM for 2 family members.',
            type: 'info'
        });
    }, 45000);

    // User delay notification
    setTimeout(() => {
        addNotification('vendor', {
            icon: '⏰',
            title: 'Citizen Running Late',
            message: 'Mohammed Ismail (TKN-0105) notified they will arrive 15 minutes late for 2:00 PM slot.',
            type: 'warning'
        });
    }, 55000);

    // Govt audit notice
    setTimeout(() => {
        addNotification('vendor', {
            icon: '📋',
            title: 'Government Audit Scheduled',
            message: 'Monthly inventory audit scheduled for April 10. Ensure stock records are updated.',
            type: 'info'
        });
    }, 70000);

    // Additional government stock
    setTimeout(() => {
        addNotification('vendor', {
            icon: '📦',
            title: 'Emergency Stock Approved',
            message: 'Government approved emergency supply: Oil 40L, Kerosene 30L. Arrive within 48 hrs.',
            type: 'success'
        });
    }, 85000);
}


/* ================================================================
   GOVERNMENT NOTIFICATIONS — Auto-generated on events
   - Citizen feedback on food quality
   - Vendor stock updates
   - Supply and demand alerts
   ================================================================ */

function initGovtNotifications() {
    // Dashboard ready
    addNotification('govt', {
        icon: '🏛️',
        title: 'Dashboard Active',
        message: 'National PDS monitoring dashboard loaded. 645 shops online.',
        type: 'success'
    });

    // Citizen feedback — positive
    setTimeout(() => {
        addNotification('govt', {
            icon: '⭐',
            title: 'Citizen Feedback — Amritsar',
            message: 'Rajesh Kumar rated Sharma FPS ⭐⭐⭐⭐⭐: "Excellent service, no waiting, fresh stock."',
            type: 'success'
        });
    }, 8000);

    // Vendor stock update
    setTimeout(() => {
        addNotification('govt', {
            icon: '📦',
            title: 'Stock Update — Patiala',
            message: '12 shops in Patiala reported rice stock below 15%. Immediate dispatch recommended.',
            type: 'danger'
        });
    }, 18000);

    // Supply-demand mismatch
    setTimeout(() => {
        addNotification('govt', {
            icon: '📊',
            title: 'Supply-Demand Alert — Ludhiana',
            message: 'Wheat demand exceeds supply by 23% in Ludhiana district. 18,000 kg additional supply needed.',
            type: 'warning'
        });
    }, 28000);

    // Citizen feedback — negative
    setTimeout(() => {
        addNotification('govt', {
            icon: '😡',
            title: 'Negative Feedback — Bathinda',
            message: 'Suresh Patil: "Rice quality was poor, grains were broken and stale." Sentiment: Negative.',
            type: 'danger'
        });
    }, 40000);

    // Vendor stock report
    setTimeout(() => {
        addNotification('govt', {
            icon: '✅',
            title: 'Monthly Report — Mohali',
            message: 'All 50 shops in Mohali submitted monthly stock reports. 98% stock utilization achieved.',
            type: 'success'
        });
    }, 52000);

    // Supply chain alert
    setTimeout(() => {
        addNotification('govt', {
            icon: '🚛',
            title: 'Supply Chain Update',
            message: 'FCI warehouse Jalandhar dispatched 32,000 kg grain to 95 shops. ETA: 24 hours.',
            type: 'info'
        });
    }, 62000);

    // Feedback quality analytics
    setTimeout(() => {
        addNotification('govt', {
            icon: '📈',
            title: 'Feedback Analytics — Weekly',
            message: 'Overall sentiment: 72% Positive, 18% Neutral, 10% Negative. Top issue: Wait times in Patiala.',
            type: 'info'
        });
    }, 75000);

    // Demand forecast
    setTimeout(() => {
        addNotification('govt', {
            icon: '🧠',
            title: 'AI Demand Forecast',
            message: 'Predicted 15% spike in oil demand next week across Punjab. Pre-position additional stock.',
            type: 'warning'
        });
    }, 88000);
}


/* ================================================================
   HOOK INTO EXISTING SYSTEM — Trigger notifications on real events
   ================================================================ */

// Override / extend bookSlot to fire citizen notification
const _originalBookSlot = typeof bookSlot === 'function' ? bookSlot : null;
if (_originalBookSlot) {
    // We'll hook via event instead to avoid breaking the chain
}

// Watch for citizen booking to trigger citizen notification
function notifOnBooking(tokenId, vendorName, slotTime, slotDate) {
    addNotification('citizen', {
        icon: '✅',
        title: 'Slot Booked Successfully',
        message: `Token ${tokenId} confirmed at ${vendorName}. Slot: ${slotDate}, ${slotTime}.`,
        type: 'success'
    });

    // Also notify the vendor side
    addNotification('vendor', {
        icon: '🎫',
        title: 'New Token Generated',
        message: `New booking: ${tokenId} at ${slotTime} slot. Prepare for service.`,
        type: 'info'
    });
}

// Fire when vendor reports delay — notify citizens
function notifOnVendorDelay(vendorName, duration, reason) {
    const reasonLabels = {
        stock: 'Awaiting Stock Arrival',
        technical: 'Technical/Server Issue',
        staff: 'Staff Shortage',
        emergency: 'Emergency Closure'
    };
    const durationLabels = {
        '15': '15 minutes',
        '30': '30 minutes',
        '60': '1 hour',
        '120': '2 hours',
        'closed': 'the rest of the day'
    };

    addNotification('citizen', {
        icon: '⚠️',
        title: `Vendor Delay — ${vendorName}`,
        message: `Delayed by ${durationLabels[duration] || duration} due to ${reasonLabels[reason] || reason}. Your slot may be affected.`,
        type: 'warning'
    });

    // Also notify government
    addNotification('govt', {
        icon: '⚠️',
        title: `Vendor Delay Reported`,
        message: `${vendorName} reported ${durationLabels[duration] || duration} delay. Reason: ${reasonLabels[reason] || reason}.`,
        type: 'warning'
    });
}

// Fire when stock is updated — notify relevant parties
function notifOnStockUpdate(item, qty, vendorName) {
    addNotification('citizen', {
        icon: '📦',
        title: 'Stock Update',
        message: `${item} stock updated (+${qty}) at ${vendorName}. Check availability!`,
        type: 'info'
    });

    addNotification('govt', {
        icon: '📦',
        title: 'Vendor Stock Update',
        message: `${vendorName} added ${qty} ${item}. Inventory records updated.`,
        type: 'info'
    });
}

// Fire when feedback is submitted — notify government
function notifOnFeedback(citizenName, vendorName, rating, sentiment) {
    addNotification('govt', {
        icon: sentiment.emoji,
        title: `Citizen Feedback — ${sentiment.label}`,
        message: `${citizenName} rated ${vendorName} ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}: ${sentiment.label} sentiment.`,
        type: sentiment.score > 0 ? 'success' : (sentiment.score < 0 ? 'danger' : 'info')
    });
}

// Fire when token is served — notify citizen
function notifOnTokenServed(tokenId, citizenName) {
    addNotification('citizen', {
        icon: '✅',
        title: 'Collection Complete',
        message: `Token ${tokenId} has been served. Your ration has been collected. Please rate your experience.`,
        type: 'success'
    });
}
