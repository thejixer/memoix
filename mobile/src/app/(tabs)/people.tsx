import { useRouter } from 'expo-router';
import { profilePath } from '../../profile';
import LibraryScreen from '../../screens/LibraryScreen';

export default function PeopleRoute() {
  const router = useRouter();
  return (
    <LibraryScreen onOpenProfile={(kind, id) =>
      router.push({ pathname: profilePath(kind), params: id === undefined ? {} : { id: String(id) } })
    } />
  );
}
