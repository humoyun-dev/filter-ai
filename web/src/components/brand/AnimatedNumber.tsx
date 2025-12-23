import { motion, useSpring, useTransform } from "framer-motion";
import { useEffect } from "react";

type AnimatedNumberProps = {
  value: number;
  decimals?: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
};

export function AnimatedNumber({ value, decimals = 0, duration = 0.9, prefix = "", suffix = "" }: AnimatedNumberProps) {
  const spring = useSpring(0, { stiffness: 120, damping: 20, duration });
  const display = useTransform(spring, (v) => `${prefix}${v.toFixed(decimals)}${suffix}`);

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  return <motion.span>{display}</motion.span>;
}
