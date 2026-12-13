// Standard keyboard handling for form screens: the active input stays visible
// when the keyboard opens, and tapping outside any field dismisses it.
//
// - iOS: KeyboardAvoidingView with "padding", dismiss the keyboard on drag.
// - Android (edge-to-edge since SDK 54: the window does NOT resize for the
//   keyboard): the content gets a bottom padding of exactly the part of this
//   view the keyboard covers (view bottom − keyboard top, both on screen),
//   plus a margin because switching to a field with a taller keyboard (a
//   password or number field adds a number row, 41 dp on Gboard) sends no new
//   keyboard event. Back to 0 when the keyboard closes — a "height"
//   KeyboardAvoidingView left the screen short by the navigation-bar inset
//   after it closed (a grey band at the bottom). Scrolling keeps the keyboard
//   open, so the next field and the submit button can be reached while typing
//   (dismiss with Back or a tap outside).
// - keyboardVerticalOffset: the navigation header height for screens shown
//   with a header (iOS only; default 0).
// - keyboardShouldPersistTaps="handled" so taps on buttons/inputs still work
//   while the keyboard is open.

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  type StyleProp,
  TouchableWithoutFeedback,
  View,
  type ViewStyle,
} from "react-native";

const IOS = Platform.OS === "ios";
const KEYBOARD_GROWTH_MARGIN = 56;

/**
 * Android: the bottom padding `view` needs so nothing in it sits under the
 * open keyboard (0 while it is closed, and always 0 on iOS).
 */
export function useKeyboardInset(view: RefObject<View | null>, margin: number = KEYBOARD_GROWTH_MARGIN): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    if (IOS) return;
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      const keyboardTop = e.endCoordinates.screenY;
      const node = view.current;
      if (!node) { setInset(e.endCoordinates.height + margin); return; }
      // measureInWindow is relative to the area below the status bar, the
      // keyboard top is in screen coordinates: add the status bar back.
      node.measureInWindow((_x, y, _w, h) => {
        const bottom = y + h + (StatusBar.currentHeight ?? 0);
        setInset(Math.max(0, bottom - keyboardTop) + margin);
      });
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => setInset(0));
    return () => { show.remove(); hide.remove(); };
  }, [view, margin]);
  return inset;
}

/** Whether the on-screen keyboard is open (keyboard events; both platforms). */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setOpen(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return open;
}

export function KeyboardAwareScroll({
  children,
  contentContainerStyle,
  offset = 0,
  style,
}: {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  offset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const box = useRef<View>(null);
  const inset = useKeyboardInset(box);
  const scroll = (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <ScrollView
        contentContainerStyle={contentContainerStyle}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={IOS ? "on-drag" : "none"}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </TouchableWithoutFeedback>
  );
  if (!IOS) {
    return <View ref={box} style={[{ flex: 1, paddingBottom: inset }, style]}>{scroll}</View>;
  }
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={offset} style={[{ flex: 1 }, style]}>
      {scroll}
    </KeyboardAvoidingView>
  );
}

/**
 * Drop-in for <KeyboardAvoidingView behavior="padding">: unchanged on iOS; on
 * Android the measured keyboard inset (above) as bottom padding, added only
 * while the keyboard is open so the style's own padding is kept otherwise.
 * `margin`: extra room above the keyboard (default 56 dp, for a field switch
 * to a taller keyboard such as a password's); forms without password fields
 * can pass less.
 * `sheet`: the backdrop of a Modal. A Modal is its own dialog window, which
 * Android resizes for the keyboard itself (checked on Android 16: the whole
 * sheet sits above the keyboard), so there is nothing to add — any padding
 * would count the keyboard twice and squeeze the sheet off the screen.
 */
export function KeyboardAvoider({
  children, style, offset = 0, sheet = false, margin = KEYBOARD_GROWTH_MARGIN,
}: { children: ReactNode; style?: StyleProp<ViewStyle>; offset?: number; sheet?: boolean; margin?: number }) {
  const box = useRef<View>(null);
  const inset = useKeyboardInset(box, margin);
  if (!IOS) {
    const pad = sheet ? 0 : inset;
    return <View ref={box} style={pad > 0 ? [style, { paddingBottom: pad }] : style}>{children}</View>;
  }
  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={offset} style={style}>
      {children}
    </KeyboardAvoidingView>
  );
}
