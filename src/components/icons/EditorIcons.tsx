/* eslint-disable react/jsx-props-no-spreading */
import type { SVGProps } from 'react';

export function FileDownloadFill(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        fill="currentColor"
        d="m16 2l5 5v14.008a.993.993 0 0 1-.993.992H3.993A1 1 0 0 1 3 21.008V2.992C3 2.444 3.445 2 3.993 2zm-3 10V8h-2v4H8l4 4l4-4z"
      />
    </svg>
  );
}

export function SignOutFill(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        fill="currentColor"
        d="M4 5.4A1.4 1.4 0 0 1 5.4 4h6.2A1.4 1.4 0 0 1 13 5.4V8a1 1 0 1 0 2 0V5.4A3.4 3.4 0 0 0 11.6 2H5.4A3.4 3.4 0 0 0 2 5.4v13.2A3.4 3.4 0 0 0 5.4 22h6.2a3.4 3.4 0 0 0 3.4-3.4V16a1 1 0 1 0-2 0v2.6a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 18.6z"
      />
      <path
        fill="currentColor"
        d="M17.293 8.293a1 1 0 0 1 1.414 0l3 3a1 1 0 0 1 0 1.414l-3 3a1 1 0 0 1-1.414-1.414L18.586 13H7a1 1 0 1 1 0-2h11.586l-1.293-1.293a1 1 0 0 1 0-1.414"
      />
    </svg>
  );
}

export function PendingInvite({
  width = 33,
  height = 32,
  envelop,
  halfCircle,
  ...props
}: SVGProps<SVGSVGElement> & {
  envelop?: string;
  halfCircle?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox="0 0 33 32"
      fill="none"
      {...props}
    >
      <title>Pending invitation</title>
      <rect width={31} height={31} x={0.5} y={0.5} stroke="#096DD9" rx={15.5} />
      <path
        fill={envelop ?? '#fff'}
        d="M10.333 12v8h11.333v-8H10.334ZM16 16.133l-3.2-2.8h6.433L16 16.133Zm-2.4-.333-1.933 1.933v-3.6L13.6 15.8Zm1 .867.967.833c.133.1.267.167.433.167.167 0 .3-.067.433-.167l.867-.767 1.933 1.933H12.6l2-2Zm3.733-.8 2-1.733V17.9l-2-2.034Z"
      />
      <path
        stroke={halfCircle ?? '#fff'}
        strokeLinecap="round"
        strokeWidth={3}
        d="M31.281 11.258a16 16 0 0 0-8.439-9.721"
      />
    </svg>
  );
}

export function StashUsersCrown(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        fill="currentColor"
        d="M8.005 4.782c-.044-.225.23-.413.44-.321c.76.332 2.14.607 3.193-1.032a.297.297 0 0 1 .49 0c1.051 1.639 2.432 1.364 3.192 1.032c.21-.092.484.096.44.32l-.449 2.337s-.047.054-.157.135c.098.204.193.435.27.676a2.643 2.643 0 1 1-.8 3.613a3.74 3.74 0 0 1-2.756 1.208a3.74 3.74 0 0 1-2.757-1.208a2.643 2.643 0 1 1-.831-3.634q.11-.361.287-.689a1 1 0 0 1-.113-.101zm1.949 3.025l-.036.069A2.25 2.25 0 1 0 14.118 9c0-.727-.226-1.108-.287-1.198c-.492.115-1.13.198-1.948.198c-.807 0-1.44-.08-1.93-.193M6.868 8.5a1.643 1.643 0 1 0 1.59 2.061a3.7 3.7 0 0 1-.34-1.484a1.64 1.64 0 0 0-1.25-.577m10 3.286a1.643 1.643 0 1 0-1.251-2.708c-.01.528-.13 1.03-.338 1.482a1.644 1.644 0 0 0 1.589 1.226m-1.764 1.629c-.61-.173-1.188.034-1.583.297c-.36.238-.942.524-1.653.524s-1.294-.286-1.653-.524c-.396-.263-.973-.47-1.583-.297a12 12 0 0 0-.477.145l-.96.315a3.8 3.8 0 0 0-.843.399a.5.5 0 0 0-.267-.573a2.4 2.4 0 0 1-.365-.218a1.07 1.07 0 0 0-.901-.186a8 8 0 0 0-.46.137l-.685.225a2.63 2.63 0 0 0-1.73 1.843l-.007.027l-.291 2.106c-.113.816.325 1.674 1.22 1.887q.371.091.884.175a.5.5 0 1 0 .16-.988a11 11 0 0 1-.813-.16c-.304-.072-.516-.374-.46-.777l.283-2.049c.141-.52.54-.94 1.066-1.114l.685-.225q.2-.065.401-.12l.007.002a.2.2 0 0 1 .054.027c.129.093.303.205.517.308a.5.5 0 0 0 .205.05a3.7 3.7 0 0 0-1.114 1.84l-.006.026l-.339 1.882c-.215 1.197.41 2.486 1.736 2.796c1.174.274 3.038.555 5.736.555s4.56-.281 5.735-.555c1.327-.31 1.951-1.6 1.736-2.796l-.338-1.882l-.007-.026a3.7 3.7 0 0 0-1.137-1.86a.5.5 0 0 0 .36-.03c.215-.103.389-.215.518-.308a.2.2 0 0 1 .059-.028h.001q.203.053.401.12l.686.224c.526.173.924.594 1.066 1.114l.283 2.049c.056.403-.157.705-.46.777q-.335.082-.813.16a.5.5 0 1 0 .16.988q.512-.085.884-.175c.895-.213 1.333-1.07 1.22-1.887l-.292-2.106l-.006-.027a2.62 2.62 0 0 0-1.73-1.843l-.685-.225a8 8 0 0 0-.46-.137a1.07 1.07 0 0 0-.901.186c-.09.065-.214.145-.365.218a.5.5 0 0 0-.219.695a3.8 3.8 0 0 0-1.025-.52l-.959-.316q-.237-.077-.476-.146m-.754 1.546c.174-.115.298-.117.345-.103q.21.06.417.127l.96.315a2.23 2.23 0 0 1 1.462 1.536l.329 1.829c.1.559-.19.973-.6 1.069c-1.054.245-2.802.516-5.395.516c-2.594 0-4.342-.27-5.395-.516c-.41-.096-.701-.51-.6-1.07l.328-1.828A2.23 2.23 0 0 1 7.664 15.3l.96-.315q.206-.068.416-.127c.048-.014.171-.012.345.103c.501.333 1.372.775 2.483.775s1.98-.442 2.482-.775"
      />
    </svg>
  );
}

export function LinkFill(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 12 12"
      {...props}
    >
      <path
        fill="currentColor"
        d="M2.548 4.906a.8.8 0 0 1 1.04.077l.496.495l-2.08 2.08l-.1.11a1.724 1.724 0 0 0 2.538 2.328l2.08-2.08l.495.495a.8.8 0 0 1 0 1.131l-1.514 1.514l-.133.126A3.224 3.224 0 0 1 .944 6.497l1.514-1.514zm5.002-1.51a.75.75 0 0 1 .976 1.132L4.528 8.526l-.084.073a.75.75 0 0 1-.976-1.133l3.998-3.998zM6.63.817a3.224 3.224 0 0 1 4.426 4.685L9.542 7.017l-.09.077a.8.8 0 0 1-1.04-.077l-.496-.495l2.08-2.08l.1-.11a1.724 1.724 0 0 0-2.538-2.328l-2.08 2.08l-.495-.495a.8.8 0 0 1 0-1.13L6.497.943z"
      />
    </svg>
  );
}

export function CopyDocumentFill(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        fill="currentColor"
        d="M14 8H4c-1.103 0-2 .897-2 2v10c0 1.103.897 2 2 2h10c1.103 0 2-.897 2-2V10c0-1.103-.897-2-2-2"
      />
      <path
        fill="currentColor"
        d="M20 2H10a2 2 0 0 0-2 2v2h8a2 2 0 0 1 2 2v8h2a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2"
      />
    </svg>
  );
}

export function Person(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        fill="currentColor"
        d="M9.775 12q-.9 0-1.5-.675T7.8 9.75l.325-2.45q.2-1.425 1.3-2.363T12 4t2.575.938t1.3 2.362l.325 2.45q.125.9-.475 1.575t-1.5.675zM4 18v-.8q0-.85.438-1.562T5.6 14.55q1.55-.775 3.15-1.162T12 13t3.25.388t3.15 1.162q.725.375 1.163 1.088T20 17.2v.8q0 .825-.587 1.413T18 20H6q-.825 0-1.412-.587T4 18"
      />
    </svg>
  );
}

export function BuildingLibrary(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      {...props}
    >
      <path
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
        d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6l9 6m-1.5 12V10.333A48.4 48.4 0 0 0 12 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12z"
      />
    </svg>
  );
}

export function Calendar(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 32 32"
      {...props}
    >
      <path
        fill="currentColor"
        d="M7.5 3A4.5 4.5 0 0 0 3 7.5v17A4.5 4.5 0 0 0 7.5 29h17a4.5 4.5 0 0 0 4.5-4.5v-17A4.5 4.5 0 0 0 24.5 3zM5 7.5A2.5 2.5 0 0 1 7.5 5h17A2.5 2.5 0 0 1 27 7.5V9H5zM5 11h22v13.5a2.5 2.5 0 0 1-2.5 2.5h-17A2.5 2.5 0 0 1 5 24.5z"
      />
    </svg>
  );
}
