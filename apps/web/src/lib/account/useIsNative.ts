'use client';
import { useSyncExternalStore } from 'react';
import { isNativeApp } from './config';

const noSubscribe = () => () => undefined;
/** `isNativeApp()` sin desajustes de hidratación: en el HTML exportado es siempre `false` y justo después, el valor real. */
export const useIsNative = (): boolean => useSyncExternalStore(noSubscribe, isNativeApp, () => false);
