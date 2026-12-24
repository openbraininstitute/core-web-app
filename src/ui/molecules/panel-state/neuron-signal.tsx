import { match } from 'ts-pattern';

import { PanelStatus, type TPanelStatus } from '@/ui/molecules/panel-state/constants';

import styles from '@/ui/molecules/panel-state/neuron-signal.module.css';

const AXON = 'M61 52C88 52 92 30 116 32S146 54 163 52';
const SENDER = [
  'M41 45C32 38 30 28 20 24',
  'M37 53C26 53 20 57 10 55',
  'M42 61C34 68 33 78 24 84',
  'M52 41C54 30 50 22 55 12',
  'M53 63C55 74 63 78 62 89',
];
const RECEIVER = [
  'M184 45C193 37 194 28 204 24',
  'M188 53C199 53 205 49 215 51',
  'M184 60C192 68 192 77 201 83',
  'M174 41C172 30 177 22 173 13',
  'M173 63C171 74 164 78 165 88',
];

function Cell({ x, branches }: { x: number; branches: string[] }) {
  return (
    <>
      {branches.map((branch) => (
        <path key={branch} d={branch} />
      ))}
      <circle cx={x} cy={52} r={12} />
    </>
  );
}

/** Two nerve cells: a signal travels while loading, and has nowhere to go when it fails. */
export function NeuronSignal({ status }: { status: TPanelStatus }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 225 100"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      className="h-24 w-54 max-w-full"
    >
      {match(status)
        .with(PanelStatus.Loading, () => (
          <>
            <g opacity={0.3}>
              <path d={AXON} />
              <Cell x={49} branches={SENDER} />
              <Cell x={176} branches={RECEIVER} />
            </g>
            <circle cx={49} cy={52} r={5} fill="currentColor" stroke="none" />
            <path d={AXON} pathLength={100} strokeWidth={4} className={styles.pulse} />
            <circle
              cx={176}
              cy={52}
              r={6}
              fill="currentColor"
              stroke="none"
              className={styles.answer}
            />
          </>
        ))
        .with(PanelStatus.Empty, () => (
          <g transform="translate(63.5 0)">
            <g opacity={0.45} strokeDasharray="1 6">
              <Cell x={49} branches={SENDER} />
              <path d="M61 52C76 52 80 42 94 42" />
            </g>
          </g>
        ))
        .with(PanelStatus.Failed, () => (
          <>
            <g opacity={0.45}>
              <Cell x={49} branches={SENDER} />
              <Cell x={176} branches={RECEIVER} />
              <path d="M61 52C76 52 84 46 94 40" />
              <path d="M132 62C142 62 152 53 163 52" />
            </g>
            <circle cx={49} cy={52} r={5} fill="currentColor" stroke="none" />
            <g className={styles.spark}>
              <path d="M103 34L107 25" />
              <path d="M106 42L116 40" />
              <path d="M101 48L106 56" />
            </g>
          </>
        ))
        .exhaustive()}
    </svg>
  );
}
