import { useEvent } from "../store/EventContext";
import "./PageStub.css";

interface PageStubProps {
  title: string;
  role: string;
  description: string;
}

export default function PageStub({ title, role, description }: PageStubProps) {
  const { selectedEvent } = useEvent();

  return (
    <div className="stub">
      <div className="stub-role">{role}</div>
      <h1 className="stub-title">{title}</h1>
      <p className="stub-description">{description}</p>
      {selectedEvent ? (
        <div className="stub-event">
          {selectedEvent.name} &middot; {selectedEvent.year}
        </div>
      ) : (
        <div className="stub-no-event">No event selected — choose one from the header.</div>
      )}
      <div className="stub-badge">Not yet built</div>
    </div>
  );
}
