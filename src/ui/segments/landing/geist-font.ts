import { Geist } from 'next/font/google';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'], preload: false });

/** The landing pages' typeface, as the class that sets `--font-geist-sans`. */
export const geistFont = geistSans.variable;
