import "./PageStub.css";

interface PageStubProps {
  title: string;
  role: string;
  description: string;
}

export default function PageStub({ title, role, description }: PageStubProps) {
  return (
    <div className="stub">
      <div className="stub-role">{role}</div>
      <h1 className="stub-title">{title}</h1>
      <p className="stub-description">{description}</p>
      <div className="stub-badge">Not yet built</div>
    </div>
  );
}
