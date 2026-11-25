export interface TourStep {
  id: string;
  target?: string; // data-tour attribute value; omit for center modal
  title: string;
  description: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  offsetY?: number;
  fallbackRect?: { top: number; left: number; width: number; height: number };
  onEnter?: () => void;
  onExit?: () => void;
}

/** Dispatch a custom event to open/close the mobile sidebar from the tour */
const openMobileSidebar = () => {
  window.dispatchEvent(new CustomEvent('guided-tour:open-mobile-sidebar'));
};
const closeMobileSidebar = () => {
  window.dispatchEvent(new CustomEvent('guided-tour:close-mobile-sidebar'));
};

export const tourSteps: TourStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to DASH! 👋',
    description:
      "Let's get you started. In a few simple steps, you'll learn how to navigate your dashboard, track UX metrics, and take action on insights to improve your projects.",
  },
  {
    id: 'sidebar',
    target: 'sidebar-nav',
    title: 'Navigation',
    description:
      'Use the sidebar to navigate between different sections of DASH. It adapts to your role, showing the tools most relevant to you.',
    position: 'right',
    onEnter: () => {
      // On mobile, open the sidebar so the target is visible
      openMobileSidebar();
    },
    onExit: () => {
      closeMobileSidebar();
    },
  },
  {
    id: 'my-projects',
    target: 'my-projects',
    title: 'My Projects',
    description:
      'Quickly access all the projects you\'re tagged to under "My Projects" in the sidebar. View project details, metrics, and test sessions at a glance.',
    position: 'right',
    onEnter: () => {
      openMobileSidebar();
    },
    onExit: () => {
      closeMobileSidebar();
    },
  },
  {
    id: 'create-survey',
    target: 'create-survey',
    title: 'Create Test Session',
    description:
      'Get ready for UT by setting clear goals, planning your approach, and ensuring the right setup for reliable results.',
    position: 'top',
  },
  {
    id: 'overall-stats',
    target: 'overall-stats',
    title: 'Overall Statistics',
    description:
      'Track UX metrics across the product lifecycle to validate design decisions, uncover usability issues early, and assess real-world performance.',
    position: 'bottom',
  },
  {
    id: 'recent-testing',
    target: 'recent-testing',
    title: 'Recent Test Sessions',
    description:
      'View the latest usability test sessions across all projects at a glance. Stay updated on testing activity and quickly access session details.',
    position: 'bottom',
  },
  {
    id: 'pulse-check',
    target: 'pulse-check-section',
    title: 'Pulse Check',
    description:
      'Get a snapshot of project health to identify what\'s on track, at risk, or needs attention.',
    position: 'bottom',
    offsetY: 30,
  },
  {
    id: 'ai-chat',
    target: 'ai-chat-window',
    title: 'DASH AI',
    description:
      'Find out how AI could help you analyse, interpret, and act on UX metrics more effectively.',
    position: 'left',
    // Pre-calculated fallback rect matching the chatbot's fixed position (bottom-20 right-6 w-[380px] h-[520px])
    get fallbackRect() {
      if (typeof window === 'undefined') return { top: 300, left: 800, width: 396, height: 536 };
      const isMobile = window.innerWidth < 1024;
      if (isMobile) {
        // On mobile the chat window is likely full-width or near-full
        return {
          top: window.innerHeight - 80 - 460 - 8,
          left: 8,
          width: Math.min(396, window.innerWidth - 16),
          height: 476,
        };
      }
      return {
        top: window.innerHeight - 80 - 520 - 8,
        left: window.innerWidth - 24 - 380 - 8,
        width: 396,
        height: 536,
      };
    },
    onEnter: () => {
      // Open the AI chatbot with a slight delay to avoid lag
      setTimeout(() => {
        const chatBtn = document.querySelector('[data-tour="ai-chat"]') as HTMLButtonElement;
        if (chatBtn) {
          const chatWindow = document.querySelector('[data-tour="ai-chat-window"]');
          if (!chatWindow) chatBtn.click();
        }
      }, 100);
    },
    onExit: () => {
      // Close the AI chatbot
      const chatWindow = document.querySelector('[data-tour="ai-chat-window"]');
      if (chatWindow) {
        const chatBtn = document.querySelector('[data-tour="ai-chat"]') as HTMLButtonElement;
        if (chatBtn) chatBtn.click();
      }
    },
  },
  {
    id: 'help-centre',
    target: 'help-centre',
    title: 'Help Centre',
    description:
      'Access guides and documentation for all DASH features. You can find the Help Centre under your profile menu in the top right corner.',
    position: 'left',
    // Dynamic fallback rect computed at render time
    get fallbackRect() {
      if (typeof window === 'undefined') return { top: 160, left: 1400, width: 200, height: 36 };
      // Try to get the actual help-centre menu item rect
      const helpItem = document.querySelector('[data-tour="help-centre"]');
      if (helpItem) {
        const r = helpItem.getBoundingClientRect();
        return { top: r.top, left: r.left, width: r.width, height: r.height };
      }
      // Fallback: estimate position based on profile dropdown trigger
      const trigger = document.querySelector('[data-tour="profile-dropdown"]');
      if (trigger) {
        const r = trigger.getBoundingClientRect();
        // Approximate the help-centre item position within the dropdown
        return { top: r.bottom + 180, left: r.right - 224, width: 224, height: 36 };
      }
      return { top: 160, left: window.innerWidth - 220, width: 200, height: 36 };
    },
    onEnter: () => {
      window.dispatchEvent(new CustomEvent('guided-tour:open-profile-dropdown'));

      // Wait for dropdown to render
      setTimeout(() => {
        const el = document.querySelector('[data-tour="help-centre"]');
        if (el) {
          // No scrollIntoView — dropdown is already positioned correctly
        }
      }, 300);
      // After dropdown renders, dispatch a resize to trigger rect recalculation
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 350);
    },
    onExit: () => {
      window.dispatchEvent(new CustomEvent('guided-tour:close-profile-dropdown'));
    },
  },
  {
    id: 'done',
    title: "You're all set! 🎉",
    description:
      "You're ready to explore DASH. If you ever need a refresher, you can restart this tutorial from the Help Centre.",
  },
];
