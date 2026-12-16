/**
 * The part of expo-router that the Gallery uses on the docs site.
 * `<Stack.Screen options={{ title }} />` sets the app's header title; a docs
 * page shows the title itself, so it renders nothing here.
 */
type ScreenProps = { options?: { title?: string } };

const Screen: (props: ScreenProps) => null = () => null;

export const Stack = { Screen };
