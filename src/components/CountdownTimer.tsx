"use client";

import React, { useState, useEffect } from 'react';
import { calculateTimeRemaining } from '../lib/utils';

interface CountdownTimerProps {
  endTime: Date;
  onExpire?: () => void;
  className?: string;
}

export function CountdownTimer({ endTime, onExpire, className }: CountdownTimerProps) {
  const [timeLeft, setTimeLeft] = useState(calculateTimeRemaining(endTime));

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = calculateTimeRemaining(endTime);
      setTimeLeft(remaining);

      if (remaining.total <= 0) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [endTime, onExpire]);

  if (timeLeft.total <= 0) {
    return <span className="text-brand-red font-bold">EXPIRED</span>;
  }

  const format = (num: number) => num.toString().padStart(2, '0');

  return (
    <div className={className}>
      <span className="font-mono text-brand-neon">
        {timeLeft.hours > 0 && `${format(timeLeft.hours)}:`}
        {format(timeLeft.minutes)}:{format(timeLeft.seconds)}
      </span>
    </div>
  );
}
