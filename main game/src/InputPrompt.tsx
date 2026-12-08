import { createContext, useContext } from 'react';
import { DEFAULT_BINDINGS, type MenuBindings } from './settings-types';
import { promptLabel, type InputDevice, type PromptAction } from './input-prompts';
import type { EmbeddedVrMenu } from '../../shared/play/embedded-vr-menu';

export const InputPromptContext = createContext<{ device: InputDevice; bindings: MenuBindings; vr?: ReturnType<EmbeddedVrMenu['snapshot']>; vrMenu?: EmbeddedVrMenu }>({ device: 'keyboard', bindings: DEFAULT_BINDINGS });
export const useInputPrompts = () => useContext(InputPromptContext);

export function InputPrompt({ action }: { action: PromptAction }) {
  const { device, bindings, vr } = useInputPrompts();
  return <>{promptLabel(action, device, bindings, vr?.input)}</>;
}
