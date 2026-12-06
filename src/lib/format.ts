type DateInput = Date | string | number;

export function formatDateTimeEnGb(value: DateInput): string {
  return new Date(value).toLocaleString("en-GB", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function formatDateShort(value: DateInput): string {
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTimeLocal(value: DateInput): string {
  return new Date(value).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatDateTimeDefault(value: DateInput): string {
  return new Date(value).toLocaleString();
}

export const format = (
  node: HTMLInputElement,
  formatFunction: (value: string) => string,
) => {
  function updateValue(_e: Event) {
    node.value = formatFunction(node.value);
  }

  const listeners = new AbortController();
  const { signal } = listeners;
  node.addEventListener("input", updateValue, { signal });
  node.addEventListener("paste", updateValue, { signal });

  node.value = formatFunction(node.value);

  return {
    destroy() {
      listeners.abort();
    },
  };
};

export const lobbyCode = (value: string) => {
  let formattedValue = value.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

  const groups = formattedValue.match(/.{1,4}/g) || [];

  const limitedGroups = groups.slice(0, 2);

  formattedValue = limitedGroups.join("-");

  return formattedValue;
};
