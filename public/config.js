// public/config.js

/**
 * This file is intended to be used for runtime configuration of the Lamassu UI.
 * It will be loaded by a <script> tag in the main HTML document, making the `lamassuConfig`
 * object available on the `window` object.
 *
 * This allows for easy configuration in different environments (dev, staging, prod)
 * without needing to rebuild the Vite application. This is particularly useful
 * for containerized deployments (e.g., Docker) where you can mount a different
 * `config.js` file for each environment.
 *
 * Example:
 * You can set these values based on environment variables when your container starts.
 */
window.lamassuConfig = {
    // --- Core API Endpoint ---
    // The base URL for all backend API services (CA, DMS, DevManager, etc.).
    // This should be the root of your API gateway or load balancer.
    // Example: "https://api.yourdomain.com"    
    // LAMASSU_API: "https://lab.lamassu.io/api",
    // LAMASSU_API: "https://localhost:8443/api",
    LAMASSU_API: "http://localhost:8080/api",

    // (Optional) An override URL for public-facing endpoints like VA (OCSP/CRL) and EST.
    // If not provided, these endpoints will be based on the LAMASSU_API value.
    // Useful if validation/enrollment services are hosted on a separate public domain.
    // LAMASSU_PUBLIC_API: "https://your-public-endpoint.example.com"

    // --- Authentication (OIDC) ---
    // Set to `false` to disable OIDC authentication and use a mock user for development.
    // In a production environment, this should always be `true`.
    LAMASSU_AUTH_ENABLED: true,
  
    // The OIDC provider's URL. All OIDC endpoints (.well-known, authorization, token)
    // are relative to this authority.
    // Example: "https://auth.yourdomain.com/realms/your-realm"
    LAMASSU_AUTH_AUTHORITY: "https://lab.lamassu.io/auth/realms/lamassu",
    
    // The OIDC client ID registered with your provider for this frontend application.
    LAMASSU_AUTH_CLIENT_ID: "frontend",
      
    // --- UI Customization ---
    // Set to true to enable loading of a custom footer from /public/footer.html
    LAMASSU_FOOTER_ENABLED: false,

    // Experimental browser terminal (Debian on WebAssembly) in the app bar. Its Debian image is
    // not in the repository: `pnpm run dev` downloads it into public/terminal/ (see the README).
    EXPERIMENTAL_WBTERM: false,

    // Wisp proxy through which the terminal reaches the network (EST enrollment, downloads).
    // A path such as "/wisp/" is resolved against the dashboard's own origin (ws:// or wss://);
    // an absolute ws(s):// URL is used as is. The Docker image bundles a Wisp server at /wisp/
    // (its default); `pnpm run dev` has none, so leave this empty (no network) or point it at one.
    // Wisp servers saved in the terminal's Options take precedence.
    // Example: "wss://wisp.example.com/"
    LAMASSU_TERMINAL_WISP_URL: "",

    // Default position for sileo notifications.
    TOAST_POSITION: "top-center",

    // Date format used throughout the UI (date-fns format string).
    // Default: "dd/MM/yyyy HH:mm"
    DISPLAY_DATE_FORMAT: "dd/MM/yyyy HH:mm",

    // Date+time format used when the "Display Time" option is enabled.
    // Default: "dd/MM/yyyy HH:mm:ss"
    DISPLAY_DATE_AND_TIME_FORMAT: "dd/MM/yyyy HH:mm:ss",
  
    // A comma-separated list of available connector instances for platform integrations.
    // This allows the UI to present a list of possible integrations to the user.
    // Example: "aws.123456789012.eu-west-1,aws.987654321098.us-east-1"
    LAMASSU_CONNECTORS: [
      "aws.1010101010.eu-west-1"
    ]
  };
  
