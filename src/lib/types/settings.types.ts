export type IconSettings = {
  iconDir: string;
  svgoOptions: {
    plugins: Array<string | { name: string; params?: Record<string, unknown> }>;
  };
};
