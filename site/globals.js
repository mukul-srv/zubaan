/* The ported mockup scripts are plain browser scripts that expect these as globals. Imported first so they exist. */
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Flip } from 'gsap/Flip'
import Lenis from 'lenis'

Object.assign(window, { gsap, ScrollTrigger, Flip, Lenis })
