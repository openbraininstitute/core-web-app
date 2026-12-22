/* eslint-disable react/jsx-props-no-spreading */

export function HelpIcon({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 39 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <title>Help</title>
      <path
        d="M21.5312 -0.000948202H18.3333C9.5989 -0.0165735 2.1933 6.42612 0.999964 15.0777L0.401007 19.5048C-3.33488e-05 22.4266 2.04687 25.1141 4.96874 25.5152C7.8854 25.911 10.5781 23.8641 10.9739 20.9475L11.6666 16.5204C12.1198 13.1767 14.9636 10.6819 18.3333 10.6663H21.5312C24.5885 10.6663 27.2656 12.7184 28.0468 15.6767C28.828 18.6297 27.5259 21.7444 24.8645 23.2548L23.1197 24.2548C17.6874 27.3537 14.3333 33.1297 14.3333 39.3854V41.7188C14.3333 44.6667 16.7188 47.0521 19.6666 47.0521C22.6145 47.0521 25 44.6667 25 41.7188V39.3854C24.9896 36.9688 26.2917 34.7344 28.4011 33.5469L30.1458 32.5469C37.0365 28.6511 40.427 20.5991 38.4062 12.9483C36.3802 5.29718 29.4478 -0.0205464 21.5316 0.000386942L21.5312 -0.000948202Z"
        fill="currentColor"
      />
      <path
        d="M11.9866 63.1351C11.9866 58.8976 15.4217 55.4551 19.6666 55.4551C21.7066 55.4551 23.6716 56.2727 25.1116 57.7202C26.5516 59.1676 27.3541 61.1326 27.3466 63.1726V64.1551C27.3466 68.4 23.9116 71.8351 19.6666 71.8351C15.4217 71.8351 11.9866 68.4 11.9866 64.1551V63.1351Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function CoinsIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" {...props}>
      <title>Coins</title>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        color="currentColor"
      >
        <ellipse cx="15.5" cy="11" rx="6.5" ry="2" />
        <path d="M22 15.5c0 1.105-2.91 2-6.5 2s-6.5-.895-6.5-2" />
        <path d="M22 11v8.8c0 1.215-2.91 2.2-6.5 2.2S9 21.015 9 19.8V11" />
        <ellipse cx="8.5" cy="4" rx="6.5" ry="2" />
        <path d="M6 11c-1.892-.23-3.63-.825-4-2m4 7c-1.892-.23-3.63-.825-4-2" />
        <path d="M6 21c-1.892-.23-3.63-.826-4-2V4m13 2V4" />
      </g>
    </svg>
  );
}

/** `CoinsIcon` with thicker lines, sharp at 20px. */
export function CoinsBoldIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 20 20"
      aria-hidden="true"
      {...props}
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <ellipse cx="6.25" cy="2.75" rx="5.5" ry="2" />
        <path d="M.75 2.75v12M11.75 2.75v1.5" />
        <path d="M.75 6.75c0 .9 1.65 1.56 3.41 1.84M.75 10.75c0 .9 1.65 1.56 3.41 1.84M.75 14.75c0 .9 1.65 1.56 3.41 1.84" />
        <ellipse cx="13.75" cy="8.75" rx="5.5" ry="2" />
        <path d="M8.25 8.75v8M19.25 8.75v8" />
        <path d="M8.25 12.75c0 1.105 2.462 2 5.5 2s5.5-.895 5.5-2M8.25 16.75c0 1.105 2.462 2 5.5 2s5.5-.895 5.5-2" />
      </g>
    </svg>
  );
}

export function PeopleCommunity(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 20 20" {...props}>
      <title>PeopleCommunity</title>
      <path
        fill="currentColor"
        d="M10 2a3 3 0 1 0 0 6a3 3 0 0 0 0-6M5.053 9.996q-.051.244-.051.504V14a4.99 4.99 0 0 0 1.767 3.814l-.171.05a4 4 0 0 1-4.9-2.828l-.647-2.415a1.5 1.5 0 0 1 1.061-1.837zm8.182 7.818A4.99 4.99 0 0 0 15.002 14v-3.5q-.001-.26-.05-.504l2.94.788a1.5 1.5 0 0 1 1.06 1.837l-.647 2.415a4 4 0 0 1-5.07 2.778M16.5 4a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5m-13 0a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5m4 5A1.5 1.5 0 0 0 6 10.5V14a4 4 0 0 0 8 0v-3.5A1.5 1.5 0 0 0 12.5 9z"
      />
    </svg>
  );
}

export function HierarchySquare(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" {...props}>
      <title>HierarchySquare</title>
      {/* Icon from Huge Icons by Hugeicons - undefined */}
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        color="currentColor"
      >
        <path d="M2 20c0-.943 0-1.414.293-1.707S3.057 18 4 18h1c.943 0 1.414 0 1.707.293S7 19.057 7 20s0 1.414-.293 1.707S5.943 22 5 22H4c-.943 0-1.414 0-1.707-.293S2 20.943 2 20m15 0c0-.943 0-1.414.293-1.707S18.057 18 19 18h1c.943 0 1.414 0 1.707.293S22 19.057 22 20s0 1.414-.293 1.707S20.943 22 20 22h-1c-.943 0-1.414 0-1.707-.293S17 20.943 17 20m2.5-2.5c0-3.31-.648-4-3.75-4H14.5m-10 4c0-3.31.648-4 3.75-4H9.5M12 7v4m-2-9h4c1.815 0 2 .925 2 2.5S15.815 7 14 7h-4c-1.815 0-2-.925-2-2.5S8.185 2 10 2" />
        <path d="M14.5 13.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0" />
      </g>
    </svg>
  );
}

export function CopyIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" {...props}>
      <title>Copy</title>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M0 5.09c0-.401.325-.726.727-.726h10.182c.402 0 .727.325.727.727v10.182a.727.727 0 0 1-.727.727H.727A.727.727 0 0 1 0 15.273V5.091Zm1.454.728v8.728h8.728V5.818H1.454Z"
        clipRule="evenodd"
      />
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M4.364.727c0-.402.325-.727.727-.727h10.182c.402 0 .727.325.727.727v10.182a.727.727 0 0 1-.727.727h-2.182v-1.454h1.455V1.454H5.818V2.91H4.364V.727Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function BookmarkIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" {...props}>
      <title>Bookmark</title>
      <path
        fill="#fff"
        d="M9.6 0H2.4C1.075 0 0 1.102 0 2.462v12.923c0 .34.268.615.6.615.332 0 .6-.275.6-.615v-.462a5.85 5.85 0 0 1 1.458-.154h6.684c.49-.01.98.042 1.458.154v.462c0 .34.268.615.6.615.332 0 .6-.275.6-.615V2.462c0-.654-.253-1.28-.703-1.741A2.37 2.37 0 0 0 9.6 0ZM5.4 8.615v2.462h-.6V9.23H3.6v1.846H3V9.23H1.8v1.846h-.6V6.769h9.6v4.308H6.6V8.615H5.4Zm-3-7.384h7.2c.318 0 .623.13.848.36.225.231.352.544.352.87v3.077h-.6V3.692H9v1.846h-.6V3.692H7.2v1.846h-.6V3.077H5.4v2.461H1.2V2.462c0-.68.537-1.231 1.2-1.231Zm6.942 12.308H2.658a7.357 7.357 0 0 0-1.458.123v-1.354h9.6v1.354c-.48-.09-.969-.131-1.458-.123Z"
      />
    </svg>
  );
}

export function DownloadIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" {...props}>
      <title>Download</title>
      <path
        fill="currentColor"
        d="M12.53 8.315a.744.744 0 0 0 0-1.056.753.753 0 0 0-1.06 0l-3.22 3.205V.747A.749.749 0 0 0 7.5 0a.749.749 0 0 0-.75.747v9.717L3.53 7.259a.753.753 0 0 0-1.06 0 .744.744 0 0 0 0 1.056l4.5 4.48a.75.75 0 0 0 1.06 0l4.5-4.48ZM14.25 14.506c.414 0 .75.335.75.747a.749.749 0 0 1-.75.747H.75a.749.749 0 0 1-.75-.747c0-.412.336-.747.75-.747h13.5Z"
      />
    </svg>
  );
}

export function DownloadAsBoxIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" {...props}>
      <title>DownloadAsBox</title>
      <path
        fill="currentColor"
        d="M21.086 8.804v2.21a.75.75 0 1 1-1.5 0v-2.21a2 2 0 0 0-.13-.76l-7.3 4.38v8.19q.172-.051.33-.14l2.53-1.4a.75.75 0 0 1 1 .29a.75.75 0 0 1-.3 1l-2.52 1.4a3.72 3.72 0 0 1-3.62 0l-6-3.3a3.79 3.79 0 0 1-1.92-3.27v-6.39c0-.669.18-1.325.52-1.9q.086-.155.2-.29l.12-.15a3.45 3.45 0 0 1 1.08-.93l6-3.31a3.81 3.81 0 0 1 3.62 0l6 3.31c.42.231.788.548 1.08.93a1 1 0 0 1 .12.15q.113.135.2.29a3.64 3.64 0 0 1 .49 1.9"
      />
      <path
        fill="currentColor"
        d="m22.196 17.624l-2 2a1.2 1.2 0 0 1-.39.26a1.1 1.1 0 0 1-.46.1q-.239 0-.46-.09a1.3 1.3 0 0 1-.4-.27l-2-2a.74.74 0 0 1 0-1.06a.75.75 0 0 1 1.06 0l1 1v-3.36a.75.75 0 0 1 1.5 0v3.38l1-1a.75.75 0 0 1 1.079-.02a.75.75 0 0 1-.02 1.08z"
      />
    </svg>
  );
}

export function ArrowOpenRight(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" {...props}>
      <title>ArrowOpenRight</title>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      >
        <path strokeDasharray="20" strokeDashoffset="20" d="M3 3v18">
          <animate fill="freeze" attributeName="stroke-dashoffset" dur="0.2s" values="20;0" />
        </path>
        <path strokeDasharray="16" strokeDashoffset="16" d="M7 12h13.5">
          <animate
            fill="freeze"
            attributeName="stroke-dashoffset"
            begin="0.3s"
            dur="0.2s"
            values="16;0"
          />
        </path>
        <path strokeDasharray="12" strokeDashoffset="12" d="M21 12l-7 7M21 12l-7 -7">
          <animate
            fill="freeze"
            attributeName="stroke-dashoffset"
            begin="0.5s"
            dur="0.2s"
            values="12;0"
          />
        </path>
      </g>
    </svg>
  );
}

export function ArrowSyncFilled(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 12 12" {...props}>
      <title>ArrowSyncFilled</title>
      <path
        fill="currentColor"
        d="M7.423 2.925a.6.6 0 0 0 0-.849L6.173.826a.6.6 0 0 0-.849.849l.248.247a4.1 4.1 0 0 0-2.75 6.67a.6.6 0 0 0 .93-.759A2.9 2.9 0 0 1 5.51 3.141l-.186.185a.6.6 0 0 0 .849.849zm.701.23a.6.6 0 0 0-.022.85A2.9 2.9 0 0 1 6.488 8.86l.185-.185a.6.6 0 0 0-.849-.849l-1.25 1.25a.6.6 0 0 0 0 .849l1.25 1.25a.6.6 0 0 0 .849-.849l-.248-.248a4.1 4.1 0 0 0 2.547-6.9a.6.6 0 0 0-.848-.022"
      />
    </svg>
  );
}

export function LabCompany(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 20 20"
      width={props?.width || 24}
      height={props?.height || 24}
      {...props}
    >
      <title>LabCompany</title>
      <path
        fill="currentColor"
        d="M3.2 14a.8.8 0 1 0 0 1.6h3.6a.8.8 0 0 0 0-1.6H3.2Zm7.6-6a.8.8 0 0 0 1.6 0V7a.8.8 0 0 0-1.6 0v1Zm3.2.8a.8.8 0 0 1-.8-.8V7a.8.8 0 0 1 1.6 0v1a.8.8 0 0 1-.8.8Zm2.4 0a.8.8 0 0 1-.8-.8V7a.8.8 0 0 1 1.6 0v1a.8.8 0 0 1-.8.8Z"
      />
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M20 4.4c0 .398-.236.758-.6.917V19a1 1 0 0 1-1 1H1a1 1 0 0 1-1-1V8.66a1 1 0 0 1 1.226-.975L8.6 9.4V5.317A1 1 0 0 1 8 4.4V1a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v3.4Zm-4.4 11.2v2.8h-5.4v-2.8h5.4Zm-6-1.6h6v-1.33l-14-3.255V18.4h7V15a1 1 0 0 1 1-1Zm7.6 4.399v-6.205a1 1 0 0 0-.774-.974L10.2 9.772V5.4h7.6v13h-.6v-.001ZM9.6 3.8V1.6h8.8v2.2H9.6Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function UserFilled(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" {...props}>
      <title>UserFilled</title>
      <g fill="none">
        <path d="m12.593 23.258l-.011.002l-.071.035l-.02.004l-.014-.004l-.071-.035q-.016-.005-.024.005l-.004.01l-.017.428l.005.02l.01.013l.104.074l.015.004l.012-.004l.104-.074l.012-.016l.004-.017l-.017-.427q-.004-.016-.017-.018m.265-.113l-.013.002l-.185.093l-.01.01l-.003.011l.018.43l.005.012l.008.007l.201.093q.019.005.029-.008l.004-.014l-.034-.614q-.005-.018-.02-.022m-.715.002a.02.02 0 0 0-.027.006l-.006.014l-.034.614q.001.018.017.024l.015-.002l.201-.093l.01-.008l.004-.011l.017-.43l-.003-.012l-.01-.01z" />
        <path
          fill="currentColor"
          d="M12 13c2.396 0 4.575.694 6.178 1.672c.8.488 1.484 1.064 1.978 1.69c.486.615.844 1.351.844 2.138c0 .845-.411 1.511-1.003 1.986c-.56.45-1.299.748-2.084.956c-1.578.417-3.684.558-5.913.558s-4.335-.14-5.913-.558c-.785-.208-1.524-.506-2.084-.956C3.41 20.01 3 19.345 3 18.5c0-.787.358-1.523.844-2.139c.494-.625 1.177-1.2 1.978-1.69C7.425 13.695 9.605 13 12 13m0-11a5 5 0 1 1 0 10a5 5 0 0 1 0-10"
        />
      </g>
    </svg>
  );
}

export function HorizontalResize(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" {...props}>
      <title>horizontal-resize</title>
      <g fill="none" stroke="currentColor" strokeWidth="1.5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M10 20V4m4 16V4m-4 8H6" />
        <path d="M2 12.05c-.03-1.035 4.008-3.47 4.389-2.987c.431.548-.6 2.177-.832 2.695c-.14.312-.136.448.023.76c.717 1.406 1.075 2.11.856 2.414l-.002.003C6.08 15.42 2.03 13.061 2 12.05Zm20-.1c.03 1.035-4.008 3.47-4.389 2.987c-.431-.548.6-2.177.832-2.695c.14-.312.136-.448-.023-.76c-.717-1.406-1.075-2.11-.856-2.414l.002-.003C17.92 8.58 21.97 10.939 22 11.95Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M18 12h-4" />
      </g>
    </svg>
  );
}

export function IconInjection(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 48 48" {...props}>
      <title>injection</title>
      {/* Icon from IconPark Outline by ByteDance - https://github.com/bytedance/IconPark/blob/master/LICENSE */}
      <g fill="none">
        <path d="M38.168 22.262L19.077 41.354L6.349 28.626L25.44 9.534" clipRule="evenodd" />
        <path
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="4"
          d="M38.168 22.262L19.077 41.354L6.349 28.626L25.44 9.534"
        />
        <path
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="4"
          d="m21.905 5.999l19.8 19.799m-26.871 2.828l4.243 4.243M6.35 41.353l6.363-6.363m19.092-19.092l3.534-3.535"
        />
      </g>
    </svg>
  );
}
