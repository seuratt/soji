// Compile-time checks for Button v2 (APP-504). `npx tsc --noEmit` fails if an icon button stops requiring a label.
import { Button } from "./button";

export const iconWithLabel = <Button variant="icon" aria-label="Fechar">x</Button>;
// @ts-expect-error variant="icon" requires aria-label
export const iconWithoutLabel = <Button variant="icon">x</Button>;
export const textWithoutLabel = <Button variant="secondary">Guardar</Button>;
