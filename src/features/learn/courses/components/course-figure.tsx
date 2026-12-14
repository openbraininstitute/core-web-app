'use client';

/**
 * A course's figure, for whichever course a slide's widget names. The same
 * course's figure stays mounted from slide to slide, told only its new step —
 * and whether the slide was come back to.
 */

import { match } from 'ts-pattern';

import CompartmentalFigure, { type TCompartmentalStep } from '../figures/compartmental/figure';
import ElecFigure, { type TElecStep } from '../figures/elec/figure';
import JaxleyFigure, { type TJaxleyStep } from '../figures/jaxley/figure';
import MtypesFigure, { type TMtypeStep } from '../figures/mtypes/figure';
import PhysicsFigure, { type TPhysicsStep } from '../figures/physics/figure';
import Physics2Figure, { type TPhysics2Step } from '../figures/physics2/figure';
import PlatformFigure, { type TPlatformStep } from '../figures/platform/figure';
import PythonFigure, { type TPythonStep } from '../figures/python/figure';
import SdkFigure, { type TSdkStep } from '../figures/sdk/figure';
import TmFigure, { type TTmStep } from '../figures/tm/figure';
import TransmittersFigure, { type TTransmitterStep } from '../figures/transmitters/figure';
import ValidationFigure, { type TValidationStep } from '../figures/validation/figure';

import type { TCourseWidget } from '../registry';

export default function CourseFigure({
  widget,
  back = false,
}: {
  widget: TCourseWidget;
  back?: boolean;
}) {
  const [course, step] = widget.split(':');
  return match(course)
    .with('python', () => <PythonFigure step={step as TPythonStep} back={back} />)
    .with('physics2', () => <Physics2Figure step={step as TPhysics2Step} back={back} />)
    .with('sdk', () => <SdkFigure step={step as TSdkStep} back={back} />)
    .with('physics', () => <PhysicsFigure step={step as TPhysicsStep} back={back} />)
    .with('jaxley', () => <JaxleyFigure step={step as TJaxleyStep} back={back} />)
    .with('platform', () => <PlatformFigure step={step as TPlatformStep} back={back} />)
    .with('elec', () => <ElecFigure step={step as TElecStep} back={back} />)
    .with('transmitters', () => <TransmittersFigure step={step as TTransmitterStep} back={back} />)
    .with('validation', () => <ValidationFigure step={step as TValidationStep} back={back} />)
    .with('mtypes', () => <MtypesFigure step={step as TMtypeStep} back={back} />)
    .with('compartmental', () => (
      <CompartmentalFigure step={step as TCompartmentalStep} back={back} />
    ))
    .with('tm', () => <TmFigure step={step as TTmStep} back={back} />)
    .otherwise(() => null);
}
