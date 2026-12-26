import { motion, useReducedMotion } from 'framer-motion';
import SamGPTIcon from '../ui/SamGPTIcon';
import './WelcomeScreen.css';

/**
 * Centered SamGPT welcome header rendered directly above the Liquid Glass composer.
 * Intentionally minimal to match the reference composition and keep visual focus
 * on the assistant identity and translucent composer.
 */
export default function WelcomeScreen() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.header
      className="welcome-hero"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="welcome-logo-mark">
        <SamGPTIcon size={46} />
      </div>

      <h1 className="welcome-greeting">Hi, I&apos;m SamGPT.</h1>
      <p className="welcome-subtitle">How can I help you today?</p>
    </motion.header>
  );
}
