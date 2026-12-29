import { useRouter } from 'expo-router';
import LibraryScreen from '../../screens/LibraryScreen';

export default function PeopleRoute() {
  const router = useRouter();
  return (
    <LibraryScreen
      onOpenPerson={person =>
        router.push({
          pathname: '/person-editor',
          params: person ? { id: String(person.id) } : {},
        })
      }
      onOpenTag={tag =>
        router.push({
          pathname: '/tag-editor',
          params: tag ? { id: String(tag.id) } : {},
        })
      }
    />
  );
}
