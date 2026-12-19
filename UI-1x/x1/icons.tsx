import type { ReactNode, SVGProps } from "react";

/* ==========================================================================
   Icons for the Xbox One-style dashboard.

   Original line drawings in the Xbox One's weight, not copies of Microsoft
   artwork. They inherit currentColor and sit on a 24-unit grid, so one icon
   works at 16 px in the Guide rail and at 48 px on a Home card.
   ========================================================================== */

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 24, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export const IconHome = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.5 10.5 12 3.8l8.5 6.7" />
    <path d="M5.5 9.5v9.2c0 .7.6 1.3 1.3 1.3h10.4c.7 0 1.3-.6 1.3-1.3V9.5" />
    <path d="M9.7 20v-5.1c0-.6.5-1.1 1.1-1.1h2.4c.6 0 1.1.5 1.1 1.1V20" />
  </Icon>
);

export const IconLibrary = (props: IconProps) => (
  <Icon {...props}>
    <rect x="3.5" y="4" width="7" height="7" rx="1.4" />
    <rect x="13.5" y="4" width="7" height="7" rx="1.4" />
    <rect x="3.5" y="14" width="7" height="6" rx="1.4" />
    <rect x="13.5" y="14" width="7" height="6" rx="1.4" />
  </Icon>
);

export const IconDisc = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="2.2" />
    <path d="M12 3.5a8.5 8.5 0 0 1 6 2.5" />
  </Icon>
);

export const IconPlay = (props: IconProps) => (
  <Icon {...props}>
    <path d="M8.2 5.6v12.8c0 .5.6.9 1 .6l9.6-6.4c.4-.3.4-.9 0-1.2L9.2 5c-.4-.3-1 0-1 .6Z" fill="currentColor" stroke="none" />
  </Icon>
);

export const IconPause = (props: IconProps) => (
  <Icon {...props}>
    <rect x="7" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none" />
    <rect x="13.6" y="5" width="3.4" height="14" rx="1" fill="currentColor" stroke="none" />
  </Icon>
);

export const IconNext = (props: IconProps) => (
  <Icon {...props}>
    <path d="m6 6 7 6-7 6V6Z" fill="currentColor" stroke="none" />
    <path d="m13 6 7 6-7 6V6Z" fill="currentColor" stroke="none" />
  </Icon>
);

export const IconPrevious = (props: IconProps) => (
  <Icon {...props}>
    <path d="m18 6-7 6 7 6V6Z" fill="currentColor" stroke="none" />
    <path d="m11 6-7 6 7 6V6Z" fill="currentColor" stroke="none" />
  </Icon>
);

export const IconVolume = (props: IconProps) => (
  <Icon {...props}>
    <path d="M4.5 9.5h3l4-3.2v11.4l-4-3.2h-3z" />
    <path d="M15 9.2a4 4 0 0 1 0 5.6" />
    <path d="M17.6 6.6a7.6 7.6 0 0 1 0 10.8" />
  </Icon>
);

export const IconSettings = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 13.5a7.8 7.8 0 0 0 0-3l2-1.6-2-3.4-2.5 1a7.8 7.8 0 0 0-2.6-1.5L14 2.3h-4L9.7 5a7.8 7.8 0 0 0-2.6 1.5l-2.5-1-2 3.4 2 1.6a7.8 7.8 0 0 0 0 3l-2 1.6 2 3.4 2.5-1a7.8 7.8 0 0 0 2.6 1.5l.3 2.7h4l.3-2.7a7.8 7.8 0 0 0 2.6-1.5l2.5 1 2-3.4-2-1.6Z" />
  </Icon>
);

export const IconController = (props: IconProps) => (
  <Icon {...props}>
    <path d="M7.4 7.5h9.2c2.4 0 4.2 1.8 4.4 4.2l.4 4.1c.2 2-1.4 3.7-3.4 3.7-1.2 0-2.3-.6-3-1.6l-.8-1.2c-.4-.6-1-.9-1.7-.9h-1c-.7 0-1.3.3-1.7.9l-.8 1.2c-.7 1-1.8 1.6-3 1.6-2 0-3.6-1.7-3.4-3.7l.4-4.1C3.2 9.3 5 7.5 7.4 7.5Z" />
    <path d="M8 11v3M6.5 12.5h3" />
    <circle cx="15.7" cy="11.5" r=".9" fill="currentColor" stroke="none" />
    <circle cx="17.8" cy="13.4" r=".9" fill="currentColor" stroke="none" />
  </Icon>
);

export const IconUser = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="8.2" r="3.7" />
    <path d="M4.8 20.2c.7-3.5 3.6-5.6 7.2-5.6s6.5 2.1 7.2 5.6" />
  </Icon>
);

export const IconPeople = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="9" cy="8.5" r="3.2" />
    <path d="M3.2 19.5c.6-3 2.9-4.8 5.8-4.8s5.2 1.8 5.8 4.8" />
    <path d="M15.4 5.7a3.2 3.2 0 0 1 0 5.7" />
    <path d="M17.2 14.8c2 .5 3.3 2.1 3.7 4.3" />
  </Icon>
);

export const IconFolder = (props: IconProps) => (
  <Icon {...props}>
    <path d="M3.2 7.3c0-1 .8-1.8 1.8-1.8h4l1.7 2h8.1c1 0 1.8.8 1.8 1.8v8.4c0 1-.8 1.8-1.8 1.8H5c-1 0-1.8-.8-1.8-1.8V7.3Z" />
    <path d="M3.5 10h17" />
  </Icon>
);

export const IconGrid = (props: IconProps) => (
  <Icon {...props}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.2" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.2" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.2" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.2" />
  </Icon>
);

export const IconSearch = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.5 15.5 4.3 4.3" />
  </Icon>
);

export const IconPower = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5v8" />
    <path d="M6.3 6.3a8 8 0 1 0 11.4 0" />
  </Icon>
);

export const IconRefresh = (props: IconProps) => (
  <Icon {...props}>
    <path d="M19.6 8.4V4.2h-4.2" />
    <path d="M19.3 4.7a8.3 8.3 0 1 0 1.1 8.1" />
  </Icon>
);

export const IconChevron = (props: IconProps) => (
  <Icon {...props}>
    <path d="m9 5 7 7-7 7" />
  </Icon>
);

export const IconClose = (props: IconProps) => (
  <Icon {...props}>
    <path d="m6 6 12 12M18 6 6 18" />
  </Icon>
);

export const IconClock = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7v5.4l3.2 1.9" />
  </Icon>
);

export const IconAchievement = (props: IconProps) => (
  <Icon {...props}>
    <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />
  </Icon>
);

export const IconDownload = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 3.5v10.8" />
    <path d="m7.8 10.5 4.2 4.2 4.2-4.2" />
    <path d="M4.5 17.5v1.8c0 .7.5 1.2 1.2 1.2h12.6c.7 0 1.2-.5 1.2-1.2v-1.8" />
  </Icon>
);

export const IconXbox = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.7" />
    <path d="M6.2 6.2c2.2 1.3 4 3.4 5.8 5.8 1.8-2.4 3.6-4.5 5.8-5.8" />
    <path d="M6.2 17.8c1.5-3 3.5-5 5.8-7.4 2.3 2.4 4.3 4.4 5.8 7.4" />
  </Icon>
);

export const IconBell = (props: IconProps) => (
  <Icon {...props}>
    <path d="M6.2 9.2a5.8 5.8 0 0 1 11.6 0c0 4.2 1.5 5.5 2.2 6.1.3.3.1.8-.3.8H4.3c-.4 0-.6-.5-.3-.8.7-.6 2.2-1.9 2.2-6.1Z" />
    <path d="M9.6 19.2a2.6 2.6 0 0 0 4.8 0" />
  </Icon>
);

export const IconHeart = (props: IconProps) => (
  <Icon {...props}>
    <path d="M12 20.2c-.3 0-.7-.1-.9-.4C7.4 16.4 4 13.5 4 9.6 4 7 6 5 8.5 5c1.4 0 2.7.6 3.5 1.8C12.8 5.6 14.1 5 15.5 5 18 5 20 7 20 9.6c0 3.9-3.4 6.8-7.1 10.2-.2.3-.6.4-.9.4Z" />
  </Icon>
);

export const IconInfo = (props: IconProps) => (
  <Icon {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 10.5v6" />
    <circle cx="12" cy="7.6" r=".9" fill="currentColor" stroke="none" />
  </Icon>
);

export const IconCpu = (props: IconProps) => (
  <Icon {...props}>
    <rect x="7" y="7" width="10" height="10" rx="1.5" />
    <rect x="10" y="10" width="4" height="4" rx=".6" />
    <path d="M9 3.5v3M12 3.5v3M15 3.5v3M9 17.5v3M12 17.5v3M15 17.5v3M3.5 9h3M3.5 12h3M3.5 15h3M17.5 9h3M17.5 12h3M17.5 15h3" />
  </Icon>
);
