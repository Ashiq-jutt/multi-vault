/**
 * MultiVault entrypoint.
 *
 * gesture-handler must be imported before anything else touches the navigation
 * tree, otherwise touch handling silently degrades on Android.
 */
import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import { name as appName } from './app.json';
import App from './src/app/App';

AppRegistry.registerComponent(appName, () => App);
