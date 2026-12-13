import type { ReactNode } from "react";
import type { CustomNodeElementProps, RawNodeDatum } from "react-d3-tree";

export function formatChatHistoryModel(value: string | null): string | undefined {
  if (!value) return undefined;

  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

export function highlightModelSyntax(value: string): ReactNode[] {
  const tokenPattern =
    /"(?:\\.|[^"\\])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b|\[|\]|[{}:,]/g;
  const tokens: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenPattern.exec(value)) !== null) {
    const token = match[0];
    if (match.index > cursor) {
      tokens.push(value.slice(cursor, match.index));
    }

    const isKey =
      token.startsWith('"') && /^\s*:/.test(value.slice(tokenPattern.lastIndex));
    const tokenType = token.startsWith('"')
      ? isKey
        ? "key"
        : "string"
      : /^-?\d/.test(token)
        ? "number"
        : token === "true" || token === "false" || token === "null"
          ? "literal"
          : "punctuation";

    tokens.push(
      <span className={`model-token-${tokenType}`} key={match.index}>
        {token}
      </span>,
    );
    cursor = tokenPattern.lastIndex;
  }

  if (cursor < value.length) tokens.push(value.slice(cursor));
  return tokens;
}

function formatTreeValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value === null) return "null";
  if (value === undefined) return "";
  return JSON.stringify(value);
}

function objectToTreeNode(name: string, value: unknown): RawNodeDatum {
  if (Array.isArray(value)) {
    return {
      name,
      children: value.map((item, index) =>
        isObject(item)
          ? objectToTreeNode(
              typeof item.name === "string"
                ? item.name
                : typeof item.id === "string"
                  ? item.id
                  : `${index + 1}`,
              item,
            )
          : { name: formatTreeValue(item) },
      ),
    };
  }

  if (!isObject(value)) return { name: `${name}: ${formatTreeValue(value)}` };

  return {
    name,
    children: Object.entries(value).map(([key, item]) =>
      objectToTreeNode(key, item),
    ),
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function buildModelTree(modelText: string): RawNodeDatum {
  let model: unknown;
  try {
    model = JSON.parse(modelText);
  } catch {
    return { name: "Модель", children: [{ name: modelText }] };
  }

  if (!isObject(model)) {
    return { name: "Модель", children: [{ name: formatTreeValue(model) }] };
  }

  const rootName =
    typeof model.analysis_object === "string" ? model.analysis_object : "Модель";
  const sections: RawNodeDatum[] = [];

  if (Array.isArray(model.variables)) {
    sections.push({
      name: "Переменные",
      children: model.variables.map((variable, index) => {
        if (!isObject(variable)) return { name: `Переменная ${index + 1}` };
        const attributes: Record<string, string | number | boolean> = {
          Тип: typeof variable.type === "string" ? variable.type : "неизвестно",
        };
        if (Array.isArray(variable.values)) {
          attributes.Значения = variable.values.map(formatTreeValue).join(", ");
        }
        if (typeof variable.min === "number") attributes.Минимум = variable.min;
        if (typeof variable.max === "number") attributes.Максимум = variable.max;
        return {
          name:
            typeof variable.name === "string"
              ? variable.name
              : `Переменная ${index + 1}`,
          attributes,
        };
      }),
    });
  }

  if (isObject(model.initial)) {
    sections.push({
      name: "Начальное состояние",
      children: Object.entries(model.initial).map(([key, value]) => ({
        name: `${key}: ${formatTreeValue(value)}`,
      })),
    });
  }

  if (Array.isArray(model.transitions)) {
    sections.push({
      name: "Переходы",
      children: model.transitions.map((transition, index) =>
        isObject(transition)
          ? objectToTreeNode(
              typeof transition.name === "string"
                ? transition.name
                : `Переход ${index + 1}`,
              transition,
            )
          : { name: `Переход ${index + 1}: ${formatTreeValue(transition)}` },
      ),
    });
  }

  if (Array.isArray(model.properties)) {
    sections.push({
      name: "Свойства",
      children: model.properties.map((property, index) =>
        isObject(property)
          ? objectToTreeNode(
              typeof property.id === "string"
                ? property.id
                : `Свойство ${index + 1}`,
              property,
            )
          : { name: `Свойство ${index + 1}: ${formatTreeValue(property)}` },
      ),
    });
  }

  for (const [key, label] of [
    ["assumptions", "Допущения"],
    ["open_questions", "Открытые вопросы"],
  ] as const) {
    if (Array.isArray(model[key])) {
      sections.push({
        name: label,
        children: model[key].map((item, index) => ({
          name: `${index + 1}. ${formatTreeValue(item)}`,
        })),
      });
    }
  }

  return { name: rootName, children: sections };
}

export function renderModelTreeNode({
  nodeDatum,
  toggleNode,
}: CustomNodeElementProps): ReactNode {
  const attributes = Object.entries(nodeDatum.attributes || {}).slice(0, 2);

  return (
    <g onClick={toggleNode} className="model-tree-custom-node">
      <circle r="14" />
      <text className="model-tree-node-title" textAnchor="middle" y="-24">
        {nodeDatum.name}
      </text>
      {attributes.map(([key, value], index) => (
        <text
          key={key}
          className="model-tree-node-attribute"
          textAnchor="middle"
          y={-10 + index * 12}
        >
          {`${key}: ${String(value)}`}
        </text>
      ))}
    </g>
  );
}
