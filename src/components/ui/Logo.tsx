import { cn } from '@/lib/utils';
interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  /** 'dark' = default black "Jumma" for light backgrounds; 'light' = white "Jumma" for dark backgrounds */
  variant?: 'dark' | 'light';
}
export function Logo({
  className,
  size = 'md',
  variant = 'dark'
}: LogoProps) {
  const sizeClasses = {
    sm: 'text-lg',
    md: 'text-xl sm:text-2xl',
    lg: 'text-2xl sm:text-3xl'
  };
  return (
    <span className={cn('font-bold tracking-tight', sizeClasses[size], className)}>
      <span className="text-b2b-black">
        <span className={cn('font-extrabold', variant === 'light' ? 'text-white' : 'text-black')}>J</span>
        <span className={variant === 'light' ? 'text-white' : undefined}>umma</span>
      </span>
      <span className="text-b2b-gst">
        <span className="font-extrabold">B</span>aba
      </span>
      <span className="text-b2b-orange">.com</span>
    </span>
  );
}