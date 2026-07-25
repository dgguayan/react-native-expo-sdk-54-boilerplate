import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ForwardedRef,
} from "react";
import {
  type NativeSyntheticEvent,
  type TextInput,
  type TextInputSelectionChangeEventData,
} from "react-native";

import { Input, type InputProps } from "@/components/Input";
import { IconButton } from "@/components/ui/IconButton";

export type PasswordFieldProps = Omit<
  InputProps,
  "secureTextEntry" | "trailing"
>;

function assignRef(
  ref: ForwardedRef<TextInput>,
  value: TextInput | null,
): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref) {
    ref.current = value;
  }
}

export const PasswordField = forwardRef<TextInput, PasswordFieldProps>(
  function PasswordField(
    { onSelectionChange, ...inputProps },
    forwardedRef,
  ) {
    const inputRef = useRef<TextInput | null>(null);
    const selectionRef = useRef<
      TextInputSelectionChangeEventData["selection"] | null
    >(null);
    const focusFrameRef = useRef<number | null>(null);
    const releaseSelectionFrameRef = useRef<number | null>(null);
    const [selectionOverride, setSelectionOverride] = useState<
      TextInputSelectionChangeEventData["selection"] | undefined
    >();
    const [isVisible, setIsVisible] = useState(false);

    const setInputRef = useCallback(
      (input: TextInput | null) => {
        inputRef.current = input;
        assignRef(forwardedRef, input);
      },
      [forwardedRef],
    );

    const handleSelectionChange = useCallback(
      (
        event: NativeSyntheticEvent<TextInputSelectionChangeEventData>,
      ) => {
        selectionRef.current = event.nativeEvent.selection;
        onSelectionChange?.(event);
      },
      [onSelectionChange],
    );

    const cancelScheduledRestoration = useCallback(() => {
      if (focusFrameRef.current !== null) {
        cancelAnimationFrame(focusFrameRef.current);
        focusFrameRef.current = null;
      }
      if (releaseSelectionFrameRef.current !== null) {
        cancelAnimationFrame(releaseSelectionFrameRef.current);
        releaseSelectionFrameRef.current = null;
      }
    }, []);

    useEffect(
      () => () => {
        cancelScheduledRestoration();
      },
      [cancelScheduledRestoration],
    );

    const toggleVisibility = useCallback(() => {
      cancelScheduledRestoration();
      setSelectionOverride(selectionRef.current ?? undefined);
      setIsVisible((currentValue) => !currentValue);

      // `selection` is the cross-platform TextInput API for caret placement.
      // Keep it controlled for one committed frame, then release it so normal
      // typing remains fully native. Only the documented focus method is used
      // on the ref, which is supported by native TextInput and web host inputs.
      focusFrameRef.current = requestAnimationFrame(() => {
        focusFrameRef.current = null;
        inputRef.current?.focus();
        releaseSelectionFrameRef.current = requestAnimationFrame(() => {
          releaseSelectionFrameRef.current = null;
          setSelectionOverride(undefined);
        });
      });
    }, [cancelScheduledRestoration]);

    return (
      <Input
        ref={setInputRef}
        {...inputProps}
        onSelectionChange={handleSelectionChange}
        selection={selectionOverride ?? inputProps.selection}
        secureTextEntry={!isVisible}
        trailing={
          <IconButton
            disabled={inputProps.editable === false}
            icon={isVisible ? "eye-off-outline" : "eye-outline"}
            label={isVisible ? "Hide password" : "Show password"}
            onPress={toggleVisibility}
            selected={isVisible}
            size={19}
          />
        }
      />
    );
  },
);
