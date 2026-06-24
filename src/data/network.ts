export interface SimulatedPort {
  port: number;
  service: string;
  state: "open" | "closed" | "filtered";
}

export interface SimulatedHost {
  ip: string;
  hostname: string;
  ports: SimulatedPort[];
}

export const SIMULATED_HOSTS: SimulatedHost[] = [
  {
    ip: "192.168.1.50",
    hostname: "dc-01.internal",
    ports: [
      { port: 22, service: "ssh", state: "filtered" },
      { port: 80, service: "http", state: "open" },
      { port: 443, service: "https", state: "open" },
      { port: 3389, service: "rdp", state: "open" },
    ],
  },
  {
    ip: "10.0.4.12",
    hostname: "unknown",
    ports: [{ port: 22, service: "ssh", state: "open" }],
  },
];

export const findHostByIp = (ip: string): SimulatedHost | undefined =>
  SIMULATED_HOSTS.find((h) => h.ip === ip);
