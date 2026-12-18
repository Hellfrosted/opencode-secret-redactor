import { Context } from '@opencode/plugin/promise/plugin';

interface SecretRedactorOptions {
    /** Log a one-line summary when secrets are redacted. Defaults to true. */
    readonly log?: boolean;
}
/**
 * OpenCode v2 plugin definition. The v2 loader expects a default export object with an `id` and
 * a `setup` (Promise API) or `effect` (Effect API) function.
 */
declare const SecretRedactor: {
    id: string;
    setup: (ctx: Context) => Promise<void>;
};

export { SecretRedactor, type SecretRedactorOptions, SecretRedactor as default };
