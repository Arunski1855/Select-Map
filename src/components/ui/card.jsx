import { Children, isValidElement } from "react";

export function Card({ as = "div", interactive, selected, className, children, ...rest }) {
  const Tag = ["div", "section", "article", "li"].includes(as) ? as : "div";
  const items = Children.toArray(children);
  const isFoot = (c) => isValidElement(c) && c.type === CardFooter;
  const main = items.filter((c) => !isFoot(c));
  const foot = items.filter(isFoot);
  return (
    <Tag
      className={["ui-crd", className].filter(Boolean).join(" ")}
      data-interactive={interactive ? "" : undefined}
      data-selected={selected ? "" : undefined}
      {...rest}
    >
      {main.length > 0 && <div className="ui-crd__card">{main}</div>}
      {foot}
    </Tag>
  );
}

export function CardHeader({ title, description, icon, action, titleAs = "h3", className, children, ...rest }) {
  const Title = ["h2", "h3", "h4", "p"].includes(titleAs) ? titleAs : "h3";
  const has = (n) => n != null && n !== false && n !== "";
  return (
    <div className={["ui-crd__head", className].filter(Boolean).join(" ")} {...rest}>
      {has(icon) && <span className="ui-crd__icon">{icon}</span>}
      <div className="ui-crd__titles">
        {has(title) && <Title className="ui-crd__title">{title}</Title>}
        {has(description) && <p className="ui-crd__desc">{description}</p>}
        {children}
      </div>
      {has(action) && <div className="ui-crd__action">{action}</div>}
    </div>
  );
}

export function CardContent({ className, ...rest }) {
  return <div className={["ui-crd__body", className].filter(Boolean).join(" ")} {...rest} />;
}

export function CardFooter({ className, ...rest }) {
  return <div className={["ui-crd__foot", className].filter(Boolean).join(" ")} {...rest} />;
}
