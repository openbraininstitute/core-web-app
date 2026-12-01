'use client';

import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { getSocialMediaLinks } from '@/content/website/shared';
import FooterPanel from '@/ui/segments/landing/layout/footer/footer-panel';
import { LivingHero } from '@/ui/segments/landing/living-hero';
import { SlidingStage } from '@/ui/segments/project/walkthrough/sliding-stage';
import { Walkthrough } from '@/ui/segments/project/walkthrough/walkthrough';

import { AgentPromptsStage } from './agent-prompts';
import { AgentReady } from './agent-ready';
import {
  BRAIN_CHAPTERS,
  BRAIN_INTRO,
  BRAIN_THEME_LINKS,
  BRAIN_THEME_UNDERLINES,
  SERIF_TITLE,
} from './chapters';
import { GetStartedBrain } from './get-started-brain';
import { LandingThemes, ThemeNav } from './landing-themes';
import { ModelMosaic } from './model-mosaic';
import {
  ANALYSIS_VIDEO,
  CONFIGURATION_VIDEO,
  EarlyAdopters,
  NOTEBOOKS_VIDEO,
  StageVideo,
  TEACHING_VIDEO,
  VirtualLabsPreview,
} from './recorded-views';
import { CNS_ON_FIRST_SCREEN } from './tour-settings';

import type { TBrainScene } from './chapters';

const BrainsOpening = dynamic(() => import('./brain-views').then((m) => m.BrainsOpening));
const OriginalHomePage = dynamic(() =>
  import('@/ui/segments/project/original-home').then((m) => m.OriginalHomePage)
);
const FloatingMaleCns = dynamic(() => import('./floating-model').then((m) => m.FloatingMaleCns));
const FloatingMicrocircuit = dynamic(() =>
  import('./floating-model').then((m) => m.FloatingMicrocircuit)
);

/** How long the landing stands once its words are out before the page scrolls on by itself, ms. */
const LANDING_STAY_MS = 4000;
/**
 * The second walkthrough: the brain modeling course's three brains, a fruit fly's, a mouse's and a
 * human's, turning, and inside each what the platform holds of it. Over its landing the fly's nervous
 * system comes in inside the fly's body, walking, or (`walking` false) alone, turning.
 */
export function BrainsWalkthroughPage({
  walking = true,
  enterHref,
}: {
  walking?: boolean;
  /** Where Enter/the end lead on the public landing, where there is no workspace home to uncover. */
  enterHref?: string;
}) {
  return (
    <Walkthrough
      fullscreen
      bold
      intro={BRAIN_INTRO}
      introTail="for everyone."
      introFoot={<AgentReady />}
      introBase={<LandingThemes />}
      // On to the first screen by itself, but not ahead of the fly, whose walk takes longer.
      introStay={walking ? undefined : LANDING_STAY_MS}
      introContent={
        enterHref
          ? (actions) => <LivingHero onContinue={actions.continue} onChapter={actions.goTo} />
          : undefined
      }
      // The microcircuit, and the Male CNS where it is the landing's alone: neither would be seen again.
      introFloats={CNS_ON_FIRST_SCREEN ? 1 : 2}
      // The first screen's title, as the intro's words rise into it.
      firstTitleClass={SERIF_TITLE}
      // In-app, the home as main has it is uncovered as it ends; on the landing, Enter leads to the app.
      end="main"
      enterHref={enterHref}
      endUnder={enterHref ? undefined : <OriginalHomePage />}
      floating={(state) => (
        <>
          {(!enterHref || state.entered) && <FloatingMicrocircuit {...state} />}
          {(!enterHref || state.entered) && <FloatingMaleCns {...state} walking={walking} />}
          {(!enterHref || state.entered) &&
            (enterHref && state.chapter === BRAIN_CHAPTERS.length - 1 ? (
              <PublicTourFooter />
            ) : (
              <ThemeNav
                entered={state.entered}
                chapter={state.chapter}
                underlines={BRAIN_THEME_UNDERLINES}
                links={BRAIN_THEME_LINKS}
                goTo={state.goTo}
                playback={enterHref ? state.playback : undefined}
              />
            ))}
        </>
      )}
      chapters={BRAIN_CHAPTERS}
      // The landing's words along the foot are its way between the screens, the way on above them.
      pager={false}
      stageScrolls
      footer="clamp(64px,9.5vh,88px)"
      stage={(chapter, _colorSlot, _goTo, active, near) => (
        <SlidingStage
          scene={chapter.scene}
          active={active}
          // The first screen, on its grid.
          full={(scene) => scene === 'join' || (CNS_ON_FIRST_SCREEN && scene === 'opening')}
          // The first screen's fly brain, under its recording, is turned by hand through it.
          passThrough={(scene) => CNS_ON_FIRST_SCREEN && scene === 'opening'}
          draw={(scene) => <BrainScene scene={scene} near={near} />}
        />
      )}
    />
  );
}

/**
 * A screen's stage, in place on its screen whichever is on; only `near` it does what costs: its video loads, the
 * brains render. Its models are drawn from packs in the repo, the same signed in or not.
 */
function BrainScene({ scene, near }: { scene: TBrainScene; near: boolean }) {
  if (scene === 'opening') {
    return CNS_ON_FIRST_SCREEN ? <BrainsOpening /> : <VirtualLabsPreview near={near} />;
  }
  if (scene === 'configuration') return <StageVideo video={CONFIGURATION_VIDEO} near={near} />;
  if (scene === 'agents') return near ? <AgentPromptsStage /> : null;
  if (scene === 'teaching') return <StageVideo video={TEACHING_VIDEO} near={near} />;
  if (scene === 'analysis') return <StageVideo video={ANALYSIS_VIDEO} near={near} />;
  if (scene === 'notebooks') return <StageVideo video={NOTEBOOKS_VIDEO} near={near} />;
  if (scene === 'models') return <ModelMosaic near={near} />;
  // Getting started, beside the early adopters already on the platform.
  if (scene === 'join')
    return (
      <>
        <GetStartedBrain near={near} />
        {near && <EarlyAdopters />}
      </>
    );
  return null;
}

/** Upright on a phone, as the tour lays its screens out one above the other. */
const STACKED =
  '(max-width: 63.999rem) and (orientation: portrait), (max-width: 1023px) and (max-height: 500px)';

/**
 * Reuse the information pages' footer at the final public chapter: along the foot of the screen; upright on a phone,
 * where it would take half the screen, at the end of the chapter instead, read down to after its words and logos.
 */
function PublicTourFooter() {
  // The last chapter, on a phone, to hold the footer at its end.
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const stacked = window.matchMedia(STACKED);
    const update = () =>
      setHost(stacked.matches ? document.getElementById('walkthrough-join') : null);
    update();
    stacked.addEventListener('change', update);
    return () => stacked.removeEventListener('change', update);
  }, []);
  const panel = <MeasuredFooter placed={host ? 'absolute' : 'fixed'} />;
  return host ? createPortal(panel, host) : panel;
}

/** The footer, telling what it sits in how tall it is, for what must stay clear of it there. */
function MeasuredFooter({ placed }: { placed: 'absolute' | 'fixed' }) {
  const footer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = footer.current;
    const tour = element?.parentElement;
    if (!element || !tour) return;
    let collapsedHeight = element.getBoundingClientRect().height;
    const measure = () => {
      const height = element.getBoundingClientRect().height;
      if (!element.querySelector('details[open]')) collapsedHeight = height;
      tour.style.setProperty('--public-footer-height', `${height}px`);
      tour.style.setProperty('--public-footer-extra', `${Math.max(0, height - collapsedHeight)}px`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => {
      observer.disconnect();
      tour.style.removeProperty('--public-footer-height');
      tour.style.removeProperty('--public-footer-extra');
    };
  }, []);
  const { data: socialMediaLinks = [] } = useQuery({
    queryKey: ['public-tour', 'footer-social-links'],
    queryFn: getSocialMediaLinks,
  });
  return (
    <div
      ref={footer}
      data-public-footer
      className={`pointer-events-auto inset-x-0 bottom-0 z-[67] ${placed}`}
    >
      <FooterPanel socialMediaLinks={socialMediaLinks} />
    </div>
  );
}
