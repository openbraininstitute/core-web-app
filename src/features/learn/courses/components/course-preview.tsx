'use client';

import CourseFigure from '@/features/learn/courses/components/course-figure';
import { Embedded } from '@/features/learn/courses/embedded';
import { isCourseWidget } from '@/features/learn/courses/registry';
import ChargeWidget from '@/features/learn/courses/widgets/basics/charge-widget';
import MorphologyFigure from '@/features/learn/courses/widgets/basics/morphology-figure';
import Cortex, { isCortexStep } from '@/features/learn/courses/widgets/cortex/cortex';
import Heuristics from '@/features/learn/courses/widgets/heuristics/heuristics';
import { isStage } from '@/features/learn/courses/widgets/heuristics/shared';
import NeuronWidget from '@/features/learn/courses/widgets/neuron-widget';
import TsodyksMarkramWidget from '@/features/learn/courses/widgets/synapse/tsodyks-markram-widget';
import { cn } from '@/utils/css-class';

import type { TLearnCourse } from '@/features/learn/courses/types';

/**
 * A course's figure outside its course, live: drawn and played as on its slide, in the OBI look,
 * but kept to its box. Unframed: the card frames it, and the small pictures on the left crop it.
 */
export function CourseFigureLive({
  widget,
  className,
}: {
  widget: TLearnCourse['preview'];
  className?: string;
}) {
  return (
    <Embedded value>
      <div className={cn('learn-figure flex flex-col', className)}>
        {isStage(widget) && <Heuristics stage={widget} />}
        {isCourseWidget(widget) && <CourseFigure widget={widget} />}
        {isCortexStep(widget) && <Cortex step={widget} />}
        {widget === 'morphology' && <MorphologyFigure mode="gallery" />}
        {widget === 'charge' && <ChargeWidget />}
        {widget === 'neuron' && <NeuronWidget />}
        {widget === 'synapse-short' && <TsodyksMarkramWidget />}
      </div>
    </Embedded>
  );
}

/**
 * A course's figure on the Learn page's card: on white, inside the card's thin frame, so the figure
 * keeps the light look it is drawn in and the part to play with reads as one thing.
 */
export function CoursePreview({ widget }: { widget: TLearnCourse['preview'] }) {
  return (
    <CourseFigureLive
      widget={widget}
      className={
        // the Python course's figure is a code panel: it fills the frame, its own edges the frame's
        widget.startsWith('python:')
          ? 'overflow-hidden rounded-[12px] bg-white [&_.shadow-sm]:shadow-none'
          : 'rounded-[12px] bg-white p-[16px]'
      }
    />
  );
}
