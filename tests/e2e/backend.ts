import { execFileSync } from "node:child_process";
import path from "node:path";

const BACKEND_DIR = path.resolve(__dirname, "../../backend");

export const STORE_URL = process.env.WOOCOMMERCE_STORE_URL ?? "http://localhost:8890";

/** Runs a command in the wp-env CLI container and returns what it printed. */
export function wpEnv(args: string[]): string {
  return execFileSync("npx", ["wp-env", "run", "cli", "--", ...args], {
    cwd: BACKEND_DIR,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/** Evaluates PHP inside WordPress and returns the JSON value it passes to `pulse_result()`. */
export function wpEval<T>(php: string): T {
  const output = wpEnv([
    "wp",
    "eval",
    `function pulse_result( $value ) { echo "PULSE_RESULT=" . wp_json_encode( $value ) . "\\n"; } ${php}`,
  ]);
  const match = output.match(/^PULSE_RESULT=(.*)$/m);
  if (!match) {
    throw new Error(`The backend did not answer. Is wp-env running? Output:\n${output}`);
  }
  return JSON.parse(match[1]) as T;
}

/** Puts the demo shop back into its seeded state. */
export function seedBackend(): void {
  const output = wpEnv(["wp", "eval-file", "wp-content/pulse-backend/seed.php"]);
  if (!output.includes("Pulse Coffee is seeded")) {
    throw new Error(`Seeding the backend failed. Is wp-env running? Output:\n${output}`);
  }
}

export type BackendOrder = {
  id: number;
  status: string;
  total: string;
  email: string;
  payment_method: string;
  shipping_method: string;
  items: { name: string; quantity: number }[];
};

/** All orders in WooCommerce, newest first. */
export function listOrders(): BackendOrder[] {
  return wpEval<BackendOrder[]>(`
    $orders = array();
    foreach ( wc_get_orders( array( 'limit' => -1, 'orderby' => 'id', 'order' => 'DESC' ) ) as $order ) {
      $items = array();
      foreach ( $order->get_items() as $item ) {
        $items[] = array( 'name' => $item->get_name(), 'quantity' => $item->get_quantity() );
      }
      $orders[] = array(
        'id'              => $order->get_id(),
        'status'          => $order->get_status(),
        'total'           => $order->get_total(),
        'email'           => $order->get_billing_email(),
        'payment_method'  => $order->get_payment_method(),
        'shipping_method' => $order->get_shipping_method(),
        'items'           => $items,
      );
    }
    pulse_result( $orders );
  `);
}

/**
 * The Docker container that serves WordPress: the one whose configuration
 * publishes the store's port. Found from the configuration, so a stopped
 * container is found too.
 */
function storeContainer(): string {
  const port = new URL(STORE_URL).port || "80";
  const docker = (args: string[]) => execFileSync("docker", args, { encoding: "utf8" }).trim();
  const ids = docker(["ps", "--all", "--quiet"]).split("\n").filter(Boolean);
  const bindings = ids.length
    ? docker(["inspect", "--format", "{{.Id}} {{json .HostConfig.PortBindings}}", ...ids])
    : "";
  const line = bindings.split("\n").find((entry) => entry.includes(`"HostPort":"${port}"`));
  if (!line) {
    throw new Error(`No Docker container publishes port ${port}. Is wp-env running?`);
  }
  return line.split(" ")[0];
}

async function storeAnswers(): Promise<boolean> {
  try {
    const response = await fetch(`${STORE_URL}/wp-json/wc/store/v1/products?per_page=1&_fields=id`, {
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Takes the store offline, as an outage would. */
export function stopStore(): void {
  execFileSync("docker", ["stop", storeContainer()], { stdio: "ignore" });
}

/** Brings the store back and waits until the Store API answers again. */
export async function startStore(): Promise<void> {
  execFileSync("docker", ["start", storeContainer()], { stdio: "ignore" });
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (await storeAnswers()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("The store did not come back within 90 seconds.");
}
