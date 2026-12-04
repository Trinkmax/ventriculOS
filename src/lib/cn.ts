import { clsx, type ClassValue } from 'clsx'

export const cn = (...parts: ClassValue[]): string => clsx(parts)
